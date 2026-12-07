import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  ArrowsLeftRight,
  CaretLeft,
  CaretRight,
  Columns,
  FrameCorners,
  Image as ImageIcon,
  Plus,
  X
} from "@phosphor-icons/react"
import type { PlanChartItem } from "@phark/shared"
import { cn } from "../lib/cn"

export interface PlanLightboxState {
  symbol: string
  beforeCharts: PlanChartItem[]
  afterCharts: PlanChartItem[]
  initialMode: "side" | "slider" | "single"
  initialSide?: "before" | "after"
  initialIndex?: number
  singleOverrideUrl?: string
  singleOverrideLabel?: string
}

export function extractSnapshotCharts(snapshot: Record<string, unknown> | null | undefined): PlanChartItem[] {
  if (!snapshot || typeof snapshot !== "object") return []
  const raw = (snapshot as { charts?: unknown }).charts
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is PlanChartItem =>
      Boolean(item) && typeof item === "object" && typeof (item as { imageUrl?: unknown }).imageUrl === "string"
  )
}

function ChartThumbImage({
  src,
  alt,
  className,
  isId,
  mini = false
}: {
  src: string
  alt: string
  className: string
  isId: boolean
  mini?: boolean
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (failed || !src) {
    return (
      <div
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1.5 bg-[var(--bg-canvas)] text-center text-[var(--ink-muted)]",
          className
        )}
      >
        <ImageIcon size={mini ? 14 : 20} aria-hidden="true" />
        {!mini ? (
          <span className="px-2 text-[11px]">
            {isId ? "Chart tidak tersedia" : "Chart unavailable"}
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

export function PlanBeforeAfterGallery({
  symbol,
  beforeCharts,
  afterCharts,
  isReviewed,
  isId,
  onOpenLightbox,
  onAttachBefore,
  compact = false
}: {
  symbol: string
  beforeCharts: PlanChartItem[]
  afterCharts: PlanChartItem[]
  isReviewed: boolean
  isId: boolean
  onOpenLightbox: (state: PlanLightboxState) => void
  onAttachBefore?: () => void
  compact?: boolean
}) {
  const hasBefore = beforeCharts.length > 0
  const hasAfter = afterCharts.length > 0
  const showCompareLayout = isReviewed || hasAfter

  if (!hasBefore && !hasAfter) {
    return (
      <div className="flex h-full min-h-[150px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 text-center">
        <ImageIcon size={18} className="text-[var(--ink-muted)]" />
        <p className="text-xs text-[var(--ink-muted)]">
          {isId ? "Belum ada chart Before/After terlampir." : "No Before/After charts attached yet."}
        </p>
        {onAttachBefore ? (
          <button
            type="button"
            onClick={onAttachBefore}
            className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <Plus size={12} />
            <span>{isId ? "Tambah Chart" : "Add Chart"}</span>
          </button>
        ) : null}
      </div>
    )
  }

  if (!showCompareLayout) {
    const isSingle = beforeCharts.length === 1
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono-num text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            BEFORE · PRE-PLAN ({beforeCharts.length})
          </span>
        </div>
        <div className={cn("grid gap-2.5", isSingle ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2")}>
          {beforeCharts.map((c, idx) => (
            <button
              key={`pre-${idx}`}
              type="button"
              onClick={() =>
                onOpenLightbox({
                  symbol,
                  beforeCharts,
                  afterCharts,
                  initialMode: "single",
                  initialSide: "before",
                  initialIndex: idx
                })
              }
              className={cn(
                "group relative block w-full cursor-pointer overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left",
                beforeCharts.length === 3 && idx === 2 && "sm:col-span-2"
              )}
            >
              <ChartThumbImage
                src={c.thumbUrl || c.imageUrl}
                alt={`${symbol} before chart ${idx + 1}`}
                isId={isId}
                className={cn(
                  "w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]",
                  isSingle ? (compact ? "h-48" : "h-52") : "h-36"
                )}
              />
              <span className="font-mono-num absolute top-2 left-2 rounded-sm bg-[var(--ink-primary)]/85 px-1.5 py-0.5 text-[9.5px] font-medium tracking-wider text-[var(--bg-canvas)] uppercase">
                BEFORE {c.timeframe ? `· ${c.timeframe}` : ""}
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-num text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)] uppercase">
          BEFORE VS AFTER
        </span>
        {hasBefore && hasAfter ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  symbol,
                  beforeCharts,
                  afterCharts,
                  initialMode: "side"
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <Columns size={12} />
              <span>{isId ? "Bandingkan" : "Compare"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  symbol,
                  beforeCharts,
                  afterCharts,
                  initialMode: "slider"
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
            >
              <ArrowsLeftRight size={12} />
              <span>Slider</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono-num text-[9.5px] font-medium tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            BEFORE · PRE-PLAN
          </span>
          {hasBefore ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() =>
                  onOpenLightbox({
                    symbol,
                    beforeCharts,
                    afterCharts,
                    initialMode: hasAfter ? "side" : "single",
                    initialSide: "before",
                    initialIndex: 0
                  })
                }
                className="group relative block w-full cursor-pointer overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left"
              >
                <ChartThumbImage
                  src={beforeCharts[0].thumbUrl || beforeCharts[0].imageUrl}
                  alt={`${symbol} before chart`}
                  isId={isId}
                  className={cn(
                    "w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]",
                    compact ? "h-40" : "h-44"
                  )}
                />
                <span className="font-mono-num absolute top-2 left-2 rounded-sm bg-[var(--ink-primary)]/85 px-1.5 py-0.5 text-[9.5px] font-medium tracking-wider text-[var(--bg-canvas)] uppercase">
                  BEFORE{beforeCharts.length > 1 ? ` · 1/${beforeCharts.length}` : ""}
                </span>
              </button>
              {beforeCharts.length > 1 ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {beforeCharts.slice(1).map((c, extraIdx) => (
                    <button
                      key={`pre-extra-${extraIdx}`}
                      type="button"
                      onClick={() =>
                        onOpenLightbox({
                          symbol,
                          beforeCharts,
                          afterCharts,
                          initialMode: "single",
                          initialSide: "before",
                          initialIndex: extraIdx + 1
                        })
                      }
                      className="overflow-hidden rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                    >
                      <ChartThumbImage
                        src={c.thumbUrl || c.imageUrl}
                        alt={`${symbol} before chart ${extraIdx + 2}`}
                        isId={isId}
                        mini
                        className="h-12 w-full cursor-pointer object-cover transition-opacity hover:opacity-85"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className={cn(
                "flex flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3 text-center",
                compact ? "h-40" : "h-44"
              )}
            >
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isId ? "Chart Before belum dilampirkan" : "No Before chart attached"}
              </p>
              {onAttachBefore ? (
                <button
                  type="button"
                  onClick={onAttachBefore}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                >
                  <Plus size={11} />
                  <span>{isId ? "Lengkapi Before" : "Attach Before"}</span>
                </button>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-mono-num text-[9.5px] font-medium tracking-[0.14em] text-[var(--accent-phi)] uppercase">
            AFTER · POST-REVIEW
          </span>
          {hasAfter ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() =>
                  onOpenLightbox({
                    symbol,
                    beforeCharts,
                    afterCharts,
                    initialMode: hasBefore ? "side" : "single",
                    initialSide: "after",
                    initialIndex: 0
                  })
                }
                className="group relative block w-full cursor-pointer overflow-hidden rounded-md border border-[var(--accent-phi)]/55 bg-[var(--bg-canvas)] text-left"
              >
                <ChartThumbImage
                  src={afterCharts[0].thumbUrl || afterCharts[0].imageUrl}
                  alt={`${symbol} after review chart`}
                  isId={isId}
                  className={cn(
                    "w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]",
                    compact ? "h-40" : "h-44"
                  )}
                />
                <span className="font-mono-num absolute top-2 left-2 rounded-sm bg-[var(--accent-phi)] px-1.5 py-0.5 text-[9.5px] font-medium tracking-wider text-white uppercase">
                  AFTER{afterCharts.length > 1 ? ` · 1/${afterCharts.length}` : ""}
                </span>
              </button>
              {afterCharts.length > 1 ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {afterCharts.slice(1).map((c, extraIdx) => (
                    <button
                      key={`after-extra-${extraIdx}`}
                      type="button"
                      onClick={() =>
                        onOpenLightbox({
                          symbol,
                          beforeCharts,
                          afterCharts,
                          initialMode: "single",
                          initialSide: "after",
                          initialIndex: extraIdx + 1
                        })
                      }
                      className="overflow-hidden rounded-sm border border-[var(--accent-phi)]/45 bg-[var(--bg-canvas)]"
                    >
                      <ChartThumbImage
                        src={c.thumbUrl || c.imageUrl}
                        alt={`${symbol} after chart ${extraIdx + 2}`}
                        isId={isId}
                        mini
                        className="h-12 w-full cursor-pointer object-cover transition-opacity hover:opacity-85"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className={cn(
                "flex flex-col items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3 text-center",
                compact ? "h-40" : "h-44"
              )}
            >
              <p className="text-[11px] text-[var(--ink-muted)]">
                {isId ? "Belum ada chart After" : "No After chart attached"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function PlanChartLightbox({
  state,
  isId,
  onClose
}: {
  state: PlanLightboxState | null
  isId: boolean
  onClose: () => void
}) {
  const canCompare = Boolean(
    state &&
      !state.singleOverrideUrl &&
      state.beforeCharts.length > 0 &&
      state.afterCharts.length > 0
  )

  const [mode, setMode] = useState<"side" | "slider" | "single">("single")
  const [beforeIdx, setBeforeIdx] = useState(0)
  const [afterIdx, setAfterIdx] = useState(0)
  const [singleIdx, setSingleIdx] = useState(0)
  const [sliderPos, setSliderPos] = useState(50)
  const sliderBoxRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)

  const flatCharts = useMemo(() => {
    if (!state) return []
    if (state.singleOverrideUrl) {
      return [
        {
          url: state.singleOverrideUrl,
          label: state.singleOverrideLabel || "CHART",
          tone: "before" as const
        }
      ]
    }
    return [
      ...state.beforeCharts.map((c, i) => ({
        url: c.imageUrl,
        label: `BEFORE${state.beforeCharts.length > 1 ? ` #${i + 1}` : ""}`,
        tone: "before" as const
      })),
      ...state.afterCharts.map((c, i) => ({
        url: c.imageUrl,
        label: `AFTER REVIEW${state.afterCharts.length > 1 ? ` #${i + 1}` : ""}`,
        tone: "after" as const
      }))
    ]
  }, [state])

  useEffect(() => {
    if (!state) return
    const nextCanCompare =
      !state.singleOverrideUrl &&
      state.beforeCharts.length > 0 &&
      state.afterCharts.length > 0
    setMode(nextCanCompare ? state.initialMode : "single")
    setBeforeIdx(state.initialSide === "before" ? state.initialIndex ?? 0 : 0)
    setAfterIdx(state.initialSide === "after" ? state.initialIndex ?? 0 : 0)
    const computedSingleIdx =
      state.initialSide === "after"
        ? state.beforeCharts.length + (state.initialIndex ?? 0)
        : state.initialIndex ?? 0
    setSingleIdx(Math.max(0, computedSingleIdx))
    setSliderPos(50)
  }, [state])

  useEffect(() => {
    if (!state) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (mode === "single" && flatCharts.length > 1) {
        if (e.key === "ArrowRight") {
          setSingleIdx((i) => (i + 1) % flatCharts.length)
        } else if (e.key === "ArrowLeft") {
          setSingleIdx((i) => (i - 1 + flatCharts.length) % flatCharts.length)
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [state, mode, flatCharts.length, onClose])

  if (!state || typeof document === "undefined") return null

  const activeBefore = state.beforeCharts[beforeIdx] ?? state.beforeCharts[0]
  const activeAfter = state.afterCharts[afterIdx] ?? state.afterCharts[0]
  const activeSingle = flatCharts[singleIdx] ?? flatCharts[0]

  const updateSliderFromClientX = (clientX: number) => {
    const rect = sliderBoxRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSliderPos(Math.max(2, Math.min(98, pct)))
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex flex-col bg-black/88 p-4 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 pb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono-num text-xs font-semibold tracking-[0.16em] text-[#D4B26A] uppercase">
            {state.symbol}
          </span>
          {canCompare ? (
            <div className="inline-flex rounded-sm border border-white/15 bg-white/5 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode("side")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1 transition-colors",
                  mode === "side" ? "bg-white text-black font-medium" : "text-white/75 hover:text-white"
                )}
              >
                <Columns size={13} />
                <span>{isId ? "Berdampingan" : "Side by Side"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("slider")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1 transition-colors",
                  mode === "slider"
                    ? "bg-white text-black font-medium"
                    : "text-white/75 hover:text-white"
                )}
              >
                <ArrowsLeftRight size={13} />
                <span>{isId ? "Slider Geser" : "Compare Slider"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("single")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1 transition-colors",
                  mode === "single"
                    ? "bg-white text-black font-medium"
                    : "text-white/75 hover:text-white"
                )}
              >
                <FrameCorners size={13} />
                <span>{isId ? "Tunggal" : "Single"}</span>
              </button>
            </div>
          ) : activeSingle ? (
            <span className="font-mono-num text-xs text-white/75">{activeSingle.label}</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close chart preview"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <X size={18} />
        </button>
      </div>

      <div
        className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === "side" && activeBefore && activeAfter ? (
          <div className="grid max-h-[82dvh] w-full gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-medium tracking-[0.14em] text-white/80 uppercase">
                  BEFORE · PRE-PLAN
                </span>
                {state.beforeCharts.length > 1 ? (
                  <div className="flex gap-1">
                    {state.beforeCharts.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setBeforeIdx(idx)}
                        className={cn(
                          "h-6 w-6 cursor-pointer rounded-sm font-mono-num text-[10px]",
                          beforeIdx === idx
                            ? "bg-white text-black font-semibold"
                            : "bg-white/10 text-white/75 hover:bg-white/20"
                        )}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-md border border-white/15 bg-black/50">
                <img
                  src={activeBefore.imageUrl}
                  alt={`${state.symbol} before`}
                  decoding="async"
                  className="max-h-[72dvh] w-full object-contain"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[11px] font-medium tracking-[0.14em] text-[#D4B26A] uppercase">
                  AFTER · POST-REVIEW
                </span>
                {state.afterCharts.length > 1 ? (
                  <div className="flex gap-1">
                    {state.afterCharts.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setAfterIdx(idx)}
                        className={cn(
                          "h-6 w-6 cursor-pointer rounded-sm font-mono-num text-[10px]",
                          afterIdx === idx
                            ? "bg-[#D4B26A] text-black font-semibold"
                            : "bg-white/10 text-white/75 hover:bg-white/20"
                        )}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-md border border-[#D4B26A]/45 bg-black/50">
                <img
                  src={activeAfter.imageUrl}
                  alt={`${state.symbol} after`}
                  decoding="async"
                  className="max-h-[72dvh] w-full object-contain"
                />
              </div>
            </div>
          </div>
        ) : mode === "slider" && activeBefore && activeAfter ? (
          <div className="flex w-full max-w-5xl flex-col items-center gap-3">
            <div
              ref={sliderBoxRef}
              onPointerDown={(e) => {
                draggingRef.current = true
                e.currentTarget.setPointerCapture(e.pointerId)
                updateSliderFromClientX(e.clientX)
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return
                updateSliderFromClientX(e.clientX)
              }}
              onPointerUp={() => {
                draggingRef.current = false
              }}
              className="relative max-h-[74dvh] w-full cursor-ew-resize select-none overflow-hidden rounded-md border border-white/15 bg-black"
            >
              <img
                src={activeAfter.imageUrl}
                alt={`${state.symbol} after`}
                draggable={false}
                decoding="async"
                className="block max-h-[74dvh] w-full object-contain"
              />
              <img
                src={activeBefore.imageUrl}
                alt={`${state.symbol} before`}
                draggable={false}
                decoding="async"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              />
              <div
                style={{ left: `${sliderPos}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-[#D4B26A]"
              >
                <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#D4B26A] bg-black/90 text-[#D4B26A]">
                  <ArrowsLeftRight size={15} />
                </div>
              </div>
              <span className="font-mono-num pointer-events-none absolute top-3 left-3 rounded-sm bg-black/75 px-2 py-0.5 text-[10px] font-medium tracking-wider text-white uppercase">
                BEFORE
              </span>
              <span className="font-mono-num pointer-events-none absolute top-3 right-3 rounded-sm bg-[#785616] px-2 py-0.5 text-[10px] font-medium tracking-wider text-white uppercase">
                AFTER
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-white/65">
              {isId
                ? "Geser pemisah kiri/kanan untuk membandingkan Before dan After."
                : "Drag divider left or right to compare Before and After."}
            </p>
          </div>
        ) : activeSingle ? (
          <div className="relative flex max-h-[82dvh] w-full items-center justify-center">
            {flatCharts.length > 1 ? (
              <button
                type="button"
                aria-label="Previous chart"
                onClick={() => setSingleIdx((i) => (i - 1 + flatCharts.length) % flatCharts.length)}
                className="absolute left-2 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-black/60 text-white hover:bg-black/80"
              >
                <CaretLeft size={18} />
              </button>
            ) : null}

            <img
              src={activeSingle.url}
              alt={activeSingle.label}
              decoding="async"
              className="max-h-[80dvh] max-w-[90vw] rounded-md object-contain"
            />

            {flatCharts.length > 1 ? (
              <button
                type="button"
                aria-label="Next chart"
                onClick={() => setSingleIdx((i) => (i + 1) % flatCharts.length)}
                className="absolute right-2 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm border border-white/15 bg-black/60 text-white hover:bg-black/80"
              >
                <CaretRight size={18} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  )
}
