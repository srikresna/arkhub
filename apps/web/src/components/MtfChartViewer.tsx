import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  Image as ImageIcon,
  X
} from "@phosphor-icons/react"
import type { TradeChartRecord } from "../lib/api"
import { useApp } from "../lib/context"
import { PHARK_EASE } from "../lib/motion"
import { Badge, FilterPillGroup, SegmentedTabs } from "./ui/Primitives"
import { cn } from "../lib/cn"

function resolveTier(phase: string): "HTF" | "MTF" | "LTF" {
  if (phase === "htf" || phase === "pre_entry") return "HTF"
  if (phase === "ltf" || phase === "post_trade") return "LTF"
  return "MTF"
}

export const MtfChartViewer = memo(function MtfChartViewer({
  charts,
  defaultLayout = "grid2"
}: {
  charts: TradeChartRecord[]
  defaultLayout?: "grid2" | "grid3" | "single"
}) {
  const { t, locale } = useApp()
  const reduced = useReducedMotion()
  const [layout, setLayout] = useState<"grid2" | "grid3" | "single">(defaultLayout)
  const [activeTier, setActiveTier] = useState<"ALL" | "HTF" | "MTF" | "LTF">("ALL")
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [slideDir, setSlideDir] = useState<1 | -1>(1)
  const [failedChartIds, setFailedChartIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setLightboxIdx(null)
    setActiveTier("ALL")
    setFailedChartIds({})
  }, [charts])

  const counts = useMemo(
    () => ({
      ALL: charts.length,
      HTF: charts.filter((c) => resolveTier(c.phase) === "HTF").length,
      MTF: charts.filter((c) => resolveTier(c.phase) === "MTF").length,
      LTF: charts.filter((c) => resolveTier(c.phase) === "LTF").length
    }),
    [charts]
  )

  const visibleCharts = useMemo(
    () =>
      activeTier === "ALL"
        ? charts
        : charts.filter((c) => resolveTier(c.phase) === activeTier),
    [charts, activeTier]
  )

  const stepLightbox = useCallback(
    (delta: 1 | -1) => {
      if (visibleCharts.length === 0) return
      setSlideDir(delta)
      setLightboxIdx((prev) =>
        prev === null ? null : (prev + delta + visibleCharts.length) % visibleCharts.length
      )
    },
    [visibleCharts.length]
  )

  useEffect(() => {
    if (lightboxIdx === null) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null)
      if (e.key === "ArrowRight") stepLightbox(1)
      if (e.key === "ArrowLeft") stepLightbox(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [lightboxIdx, stepLightbox])

  if (charts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-sm text-[var(--ink-muted)]">
        {locale === "id"
          ? "Belum ada chart HTF, MTF, atau LTF terlampir."
          : "No HTF, MTF, or LTF charts attached."}
      </div>
    )
  }

  const lightbox = lightboxIdx !== null ? visibleCharts[lightboxIdx] ?? null : null

  const gridClass =
    layout === "single"
      ? "grid-cols-1"
      : layout === "grid3"
        ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
        : "grid-cols-1 md:grid-cols-2"

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPillGroup
          value={activeTier}
          onChange={(tier) => {
            setActiveTier(tier)
            setLightboxIdx(null)
          }}
          options={(["ALL", "HTF", "MTF", "LTF"] as const).map((tier) => ({
            value: tier,
            label: `${tier} (${counts[tier]})`
          }))}
        />

        <div className="hidden md:block">
          <SegmentedTabs
            compact
            value={layout}
            onChange={setLayout}
            options={[
              { value: "grid2", label: t.journal.grid2 },
              { value: "grid3", label: t.journal.grid3 },
              { value: "single", label: t.journal.singleView }
            ]}
          />
        </div>
      </div>

      {visibleCharts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-xs text-[var(--ink-muted)]">
          {locale === "id"
            ? `Tidak ada chart pada bagian ${activeTier}.`
            : `No charts attached under ${activeTier}.`}
        </div>
      ) : (
        <motion.div layout={!reduced} className={cn("grid gap-4", gridClass)}>
          {visibleCharts.map((chart, idx) => {
            const tier = resolveTier(chart.phase)
            const tf = chart.timeframe === "custom" ? chart.customTimeframe ?? "TF" : chart.timeframe
            return (
              <motion.figure
                key={chart.id}
                layout={!reduced}
                transition={{ duration: 0.25, ease: PHARK_EASE }}
                className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="ink" className="font-mono-num">
                      {tier}
                    </Badge>
                    <Badge tone="neutral" className="font-mono-num">
                      {tf}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={`Zoom ${tier} ${tf} chart`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <ArrowsOutSimple size={15} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="block w-full overflow-hidden bg-[var(--bg-canvas)] text-left"
                >
                  {failedChartIds[chart.id] ? (
                    <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-1.5 text-[var(--ink-muted)]">
                      <ImageIcon size={22} aria-hidden="true" />
                      <span className="text-xs">
                        {locale === "id" ? "Chart tidak tersedia" : "Chart unavailable"}
                      </span>
                    </div>
                  ) : (
                    <img
                      src={layout === "single" ? chart.imageUrl : chart.thumbUrl}
                      alt={chart.caption ?? `${tier} ${tf} trading chart`}
                      width={chart.width}
                      height={chart.height}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedChartIds((prev) => ({ ...prev, [chart.id]: true }))
                      }
                      className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                    />
                  )}
                </button>
                {chart.caption ? (
                  <figcaption className="border-t border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                    {chart.caption}
                  </figcaption>
                ) : null}
              </motion.figure>
            )
          })}
        </motion.div>
      )}

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {lightbox && lightboxIdx !== null ? (
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Chart full screen zoom"
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduced ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-[80] flex flex-col bg-black/88 p-4 backdrop-blur-xs"
                  onClick={() => setLightboxIdx(null)}
                >
                  <div
                    className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 pb-3 text-white"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono-num text-xs font-semibold text-black">
                        {resolveTier(lightbox.phase)}
                      </span>
                      <span className="rounded-md border border-white/25 px-2 py-0.5 font-mono-num text-xs text-white">
                        {lightbox.timeframe === "custom"
                          ? lightbox.customTimeframe ?? "TF"
                          : lightbox.timeframe}
                      </span>
                      <span className="font-mono-num text-xs text-neutral-300">
                        {lightboxIdx + 1} / {visibleCharts.length}
                      </span>
                      {lightbox.caption ? (
                        <span className="text-sm text-neutral-200">{lightbox.caption}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {visibleCharts.length > 1 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => stepLightbox(-1)}
                            aria-label="Previous chart"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                          >
                            <CaretLeft size={18} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => stepLightbox(1)}
                            aria-label="Next chart"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                          >
                            <CaretRight size={18} aria-hidden="true" />
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(null)}
                        aria-label="Close chart zoom"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                      >
                        <X size={20} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div
                    className="mx-auto flex flex-1 items-center justify-center overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.img
                        key={lightbox.id}
                        src={lightbox.imageUrl}
                        alt={lightbox.caption ?? "Full resolution chart"}
                        width={lightbox.width}
                        height={lightbox.height}
                        decoding="async"
                        initial={reduced ? false : { opacity: 0, x: slideDir * 28, scale: 0.985 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={reduced ? undefined : { opacity: 0, x: slideDir * -28, scale: 0.985 }}
                        transition={{ duration: 0.24, ease: PHARK_EASE }}
                        className="max-h-[82dvh] w-auto rounded-lg object-contain"
                      />
                    </AnimatePresence>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </div>
  )
})
