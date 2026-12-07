import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  Check,
  CheckCircle,
  CopySimple,
  DownloadSimple,
  LockSimple,
  X
} from "@phosphor-icons/react"
import { formatAssetClassLabel } from "@phark/shared"
import { api, type TradeChartRecord } from "../lib/api"
import { useApp } from "../lib/context"
import { PHARK_EASE } from "../lib/motion"
import { BrandMark } from "../components/BrandMark"
import { MarkdownView } from "../components/MarkdownView"
import { AnimatedThemeToggler, BlurFade } from "../components/magic/MagicPrimitives"
import { Badge, Button, FilterPillGroup, SegmentedTabs, SkeletonRows } from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"
import {
  DEFAULT_SLIDE_FRAMING,
  formatPnlMetric,
  formatRMetric,
  renderShareSlideBlob,
  triggerBlobDownload
} from "../lib/shareCardRenderer"

function resolveTier(phase: string): "HTF" | "MTF" | "LTF" {
  if (phase === "htf" || phase === "pre_entry") return "HTF"
  if (phase === "ltf" || phase === "post_trade") return "LTF"
  return "MTF"
}

const TIER_ORDER: Record<string, number> = { HTF: 0, MTF: 1, LTF: 2 }

function sortCharts(charts: TradeChartRecord[]) {
  return [...charts].sort((a, b) => {
    const ta = TIER_ORDER[resolveTier(a.phase)] ?? 9
    const tb = TIER_ORDER[resolveTier(b.phase)] ?? 9
    if (ta !== tb) return ta - tb
    return a.sortOrder - b.sortOrder
  })
}

export function PublicJournalPage() {
  const { slug } = useParams<{ slug: string }>()
  const { locale, setLocale, theme, toggleTheme, t } = useApp()
  const { notify } = useToast()
  const reduced = useReducedMotion()

  const [activeTier, setActiveTier] = useState<"ALL" | "HTF" | "MTF" | "LTF">("ALL")
  const [viewMode, setViewMode] = useState<"spotlight" | "grid">("spotlight")
  const [activeIdx, setActiveIdx] = useState(0)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [downloadingCard, setDownloadingCard] = useState(false)
  const isMountedRef = useRef(true)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const query = useQuery({
    queryKey: ["public-journal", slug],
    queryFn: () => api.journal.getPublic(slug!),
    enabled: Boolean(slug),
    retry: false
  })

  const data = query.data
  const orderedCharts = useMemo(() => sortCharts(data?.charts ?? []), [data?.charts])

  const counts = useMemo(
    () => ({
      ALL: orderedCharts.length,
      HTF: orderedCharts.filter((c) => resolveTier(c.phase) === "HTF").length,
      MTF: orderedCharts.filter((c) => resolveTier(c.phase) === "MTF").length,
      LTF: orderedCharts.filter((c) => resolveTier(c.phase) === "LTF").length
    }),
    [orderedCharts]
  )

  const visibleCharts = useMemo(
    () =>
      activeTier === "ALL"
        ? orderedCharts
        : orderedCharts.filter((c) => resolveTier(c.phase) === activeTier),
    [orderedCharts, activeTier]
  )

  useEffect(() => {
    if (visibleCharts.length === 0) {
      if (activeIdx !== 0) setActiveIdx(0)
      if (lightboxIdx !== null) setLightboxIdx(null)
    } else if (activeIdx >= visibleCharts.length) {
      setActiveIdx(0)
    }
  }, [visibleCharts.length, activeIdx, lightboxIdx])

  useEffect(() => {
    if (!data) return
    const prevTitle = document.title
    const rLabel = formatRMetric(data.trade.rMultiple)
    document.title = `${data.trade.symbol} (${rLabel}) · ${data.author.handle} | ΦARK Journal`
    return () => {
      document.title = prevTitle
    }
  }, [data])

  const thesisEntries = useMemo(() => {
    if (!data) return []
    return [
      { index: "01", label: "Bias", value: data.trade.thesis.bias },
      { index: "02", label: "Narrative", value: data.trade.thesis.narrative },
      { index: "03", label: "Confluence", value: data.trade.thesis.confluence },
      {
        index: "04",
        label: t.journal.executionPsychologyLabel,
        value: data.trade.thesis.executionPsychology
      },
      {
        index: "05",
        label: t.journal.postExecutionNotesLabel,
        value: data.trade.thesis.postExecutionNotes
      }
    ].filter((item): item is { index: string; label: string; value: string } =>
      Boolean(item.value && item.value.trim().length > 0)
    )
  }, [data, t.journal])

  useEffect(() => {
    if (lightboxIdx === null) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null)
      if (e.key === "ArrowRight") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % Math.max(visibleCharts.length, 1)
        )
      }
      if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + visibleCharts.length) % Math.max(visibleCharts.length, 1)
        )
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [lightboxIdx, visibleCharts.length])

  useEffect(() => {
    if (lightboxIdx !== null || viewMode !== "spotlight" || visibleCharts.length <= 1) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        setActiveIdx((prev) => (prev + 1) % visibleCharts.length)
      }
      if (e.key === "ArrowLeft") {
        setActiveIdx((prev) => (prev - 1 + visibleCharts.length) % visibleCharts.length)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [lightboxIdx, viewMode, visibleCharts.length])

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      if (!isMountedRef.current) return
      setCopied(true)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
      notify(
        locale === "id" ? "Link jurnal publik disalin." : "Public journal link copied.",
        "success"
      )
    } catch {
      if (!isMountedRef.current) return
      notify(locale === "id" ? "Gagal menyalin link." : "Failed to copy link.", "error")
    }
  }

  const handleDownloadCard = async () => {
    if (!data) return
    setDownloadingCard(true)
    try {
      const current = visibleCharts[activeIdx] ?? orderedCharts[0] ?? null
      const blob = await renderShareSlideBlob({
        format: "ig_post",
        theme: theme === "dark" ? "dark" : "light",
        username: data.author.handle,
        assetClass: data.trade.assetClass,
        symbol: data.trade.symbol,
        direction: data.trade.direction,
        rMultiple: data.trade.rMultiple,
        netPnl: data.trade.netPnl,
        showPnl: data.share.showPnl && data.trade.netPnl !== null,
        showNotes: true,
        showSlideBadge: true,
        narrative: data.trade.thesis.narrative ?? "",
        confluence: data.trade.thesis.confluence ?? "",
        slideIndex: current ? activeIdx : 0,
        totalSlides: Math.max(visibleCharts.length, 1),
        slide: current
          ? {
              id: current.id,
              imageUrl: current.imageUrl,
              tier: resolveTier(current.phase),
              timeframe:
                current.timeframe === "custom" ? current.customTimeframe ?? "TF" : current.timeframe,
              caption: current.caption,
              naturalWidth: current.width || 1600,
              naturalHeight: current.height || 1000
            }
          : null,
        framing: DEFAULT_SLIDE_FRAMING
      })
      if (!isMountedRef.current) return
      const sym = data.trade.symbol.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase()
      triggerBlobDownload(blob, `phark-${sym}-journal.png`)
      notify(
        locale === "id" ? "Kartu PNG berhasil diunduh." : "PNG card downloaded.",
        "success"
      )
    } catch {
      if (!isMountedRef.current) return
      notify(locale === "id" ? "Gagal mengunduh kartu PNG." : "Failed to export PNG.", "error")
    } finally {
      if (isMountedRef.current) setDownloadingCard(false)
    }
  }

  const activeChart = visibleCharts[activeIdx] ?? null
  const lightboxChart = lightboxIdx !== null ? visibleCharts[lightboxIdx] ?? null : null

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link to="/" aria-label="ΦARK Home" className="flex shrink-0 items-center gap-2">
              <BrandMark variant="wordmark" className="h-4.5 w-auto shrink-0 sm:h-6" />
            </Link>
            <span className="hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" />
            <span
              className="hidden text-sm text-[var(--ink-secondary)] sm:inline"
              style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
            >
              Trading Journal
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SegmentedTabs
              layoutId="public-journal-lang"
              ariaLabel="Language switcher"
              compact
              value={locale}
              onChange={setLocale}
              options={[
                { value: "id", label: "ID" },
                { value: "en", label: "EN" }
              ]}
            />
            <AnimatedThemeToggler theme={theme} onToggle={toggleTheme} className="h-8 w-8 sm:h-9 sm:w-9" />
            {data ? (
              <Button variant="secondary" size="sm" onClick={handleCopyLink} className="hidden sm:inline-flex">
                {copied ? <Check size={14} aria-hidden="true" /> : <CopySimple size={14} aria-hidden="true" />}
                <span>
                  {copied
                    ? locale === "id"
                      ? "Tersalin"
                      : "Copied"
                    : locale === "id"
                      ? "Salin Link"
                      : "Copy Link"}
                </span>
              </Button>
            ) : null}
            <Button asChild size="sm" className="shrink-0 px-2.5 sm:px-3">
              <Link to="/">
                <span className="whitespace-nowrap">
                  {locale === "id" ? "Gabung" : "Join"}
                  <span className="hidden sm:inline"> ΦARK</span>
                </span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {query.isLoading ? (
          <div className="mx-auto max-w-3xl">
            <SkeletonRows rows={6} label={t.common.loading} />
          </div>
        ) : query.isError || !data ? (
          <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-8 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
              <LockSimple size={22} aria-hidden="true" />
            </div>
            <h1 className="phark-heading-sans mt-5 text-2xl font-semibold text-[var(--ink-primary)]">
              {locale === "id" ? "Jurnal tidak tersedia" : "Journal unavailable"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {locale === "id"
                ? "Tautan jurnal ini tidak ditemukan atau akses publiknya dinonaktifkan."
                : "This public journal link does not exist or sharing has been turned off."}
            </p>
            <div className="mt-6 flex items-center gap-2">
              <Button asChild>
                <Link to="/">{locale === "id" ? "Kembali ke Beranda" : "Back to Home"}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <BlurFade className="space-y-8">
            <section className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -left-4 select-none text-[180px] leading-none text-[var(--ink-primary)]/[0.045] sm:text-[220px]"
                style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
              >
                Φ
              </span>

              <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                    <span className="font-mono-num tracking-[0.14em] uppercase">
                      ΦARK · PUBLIC TRADE DOSSIER
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="font-mono-num">
                      {new Date(data.trade.openedAt).toLocaleDateString(
                        locale === "id" ? "id-ID" : "en-US",
                        { day: "2-digit", month: "long", year: "numeric" }
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-mono-num text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                      {data.trade.symbol}
                    </h1>
                    <span
                      title={data.trade.direction === "long" ? "Long" : "Short"}
                      aria-label={data.trade.direction === "long" ? "Long" : "Short"}
                      className={cn(
                        "inline-flex h-10 w-10 items-center justify-center rounded-xl border",
                        data.trade.direction === "long"
                          ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                          : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                      )}
                    >
                      {data.trade.direction === "long" ? (
                        <ArrowUpRight size={22} weight="bold" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight size={22} weight="bold" aria-hidden="true" />
                      )}
                    </span>
                    <Badge tone="neutral" className="font-mono-num">
                      {formatAssetClassLabel(data.trade.assetClass, locale)}
                    </Badge>
                    {data.trade.reviewStatus === "reviewed" ? (
                      <Badge tone="phi">
                        <CheckCircle size={12} weight="fill" aria-hidden="true" />
                        <span>{locale === "id" ? "Reviewed Mentor" : "Mentor Reviewed"}</span>
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <span
                      className="text-xl leading-none text-[var(--ink-primary)]"
                      style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                    >
                      φ
                    </span>
                    <span className="text-sm font-medium text-[var(--ink-primary)]">
                      {data.author.handle}
                    </span>
                    <Badge tone={data.author.roleBadgeTone}>{data.author.roleName}</Badge>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 sm:min-w-[290px]">
                  <div className="flex items-baseline justify-between gap-6">
                    <div>
                      <p className="font-mono-num text-[11px] tracking-wider text-[var(--ink-muted)] uppercase">
                        R-Multiple
                      </p>
                      <p
                        className={cn(
                          "font-mono-num mt-1 text-3xl font-semibold sm:text-4xl",
                          data.trade.rMultiple === null
                            ? "text-[var(--ink-primary)]"
                            : data.trade.rMultiple >= 0
                              ? "text-[var(--semantic-profit)]"
                              : "text-[var(--semantic-loss)]"
                        )}
                      >
                        {formatRMetric(data.trade.rMultiple)}
                      </p>
                    </div>

                    {data.share.showPnl && data.trade.netPnl !== null ? (
                      <div className="text-right">
                        <p className="font-mono-num text-[11px] tracking-wider text-[var(--ink-muted)] uppercase">
                          Net P&L
                        </p>
                        <p
                          className={cn(
                            "font-mono-num mt-1 text-xl font-semibold sm:text-2xl",
                            data.trade.netPnl >= 0
                              ? "text-[var(--semantic-profit)]"
                              : "text-[var(--semantic-loss)]"
                          )}
                        >
                          {formatPnlMetric(data.trade.netPnl)}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-w-[110px] flex-1"
                      onClick={handleCopyLink}
                    >
                      {copied ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <CopySimple size={14} aria-hidden="true" />
                      )}
                      <span>
                        {copied
                          ? locale === "id"
                            ? "Tersalin"
                            : "Copied"
                          : locale === "id"
                            ? "Salin Link"
                            : "Copy Link"}
                      </span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-w-[110px] flex-1"
                      disabled={downloadingCard}
                      onClick={handleDownloadCard}
                    >
                      <DownloadSimple size={14} aria-hidden="true" />
                      <span>{locale === "id" ? "Kartu PNG" : "Card PNG"}</span>
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            {orderedCharts.length > 0 ? (
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                  <FilterPillGroup
                    value={activeTier}
                    onChange={(tier) => {
                      setActiveTier(tier)
                      setActiveIdx(0)
                    }}
                    options={(["ALL", "HTF", "MTF", "LTF"] as const)
                      .filter((tier) => tier === "ALL" || counts[tier] > 0)
                      .map((tier) => ({
                        value: tier,
                        label: `${tier} (${counts[tier]})`
                      }))}
                  />

                  {visibleCharts.length > 1 ? (
                    <SegmentedTabs
                      compact
                      value={viewMode}
                      onChange={setViewMode}
                      options={[
                        {
                          value: "spotlight",
                          label: locale === "id" ? "Fokus" : "Spotlight"
                        },
                        {
                          value: "grid",
                          label: locale === "id" ? "Perbandingan" : "Compare"
                        }
                      ]}
                    />
                  ) : null}
                </div>

                {viewMode === "spotlight" && activeChart ? (
                  <div className="mt-5 space-y-4">
                    <div className="group relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(activeIdx)}
                        className="block w-full text-left"
                        aria-label="Zoom chart full screen"
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.img
                            key={activeChart.id}
                            src={activeChart.imageUrl}
                            alt={activeChart.caption ?? `${data.trade.symbol} chart`}
                            initial={reduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={reduced ? undefined : { opacity: 0 }}
                            transition={{ duration: 0.18, ease: PHARK_EASE }}
                            className="mx-auto max-h-[600px] w-full object-contain"
                          />
                        </AnimatePresence>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLightboxIdx(activeIdx)}
                        aria-label="Open full screen zoom"
                        className="absolute top-3 right-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--ink-primary)] backdrop-blur-xs transition-opacity hover:border-[var(--ink-primary)]"
                      >
                        <ArrowsOutSimple size={16} aria-hidden="true" />
                      </button>

                      {visibleCharts.length > 1 ? (
                        <>
                          <button
                            type="button"
                            aria-label="Previous chart"
                            onClick={() =>
                              setActiveIdx(
                                (prev) => (prev - 1 + visibleCharts.length) % visibleCharts.length
                              )
                            }
                            className="absolute top-1/2 left-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--ink-primary)] shadow-md backdrop-blur-xs transition-transform hover:scale-105"
                          >
                            <CaretLeft size={18} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next chart"
                            onClick={() =>
                              setActiveIdx((prev) => (prev + 1) % visibleCharts.length)
                            }
                            className="absolute top-1/2 right-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--ink-primary)] shadow-md backdrop-blur-xs transition-transform hover:scale-105"
                          >
                            <CaretRight size={18} aria-hidden="true" />
                          </button>
                        </>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="ink" className="font-mono-num">
                            {resolveTier(activeChart.phase)}
                          </Badge>
                          <Badge tone="neutral" className="font-mono-num">
                            {activeChart.timeframe === "custom"
                              ? activeChart.customTimeframe ?? "TF"
                              : activeChart.timeframe}
                          </Badge>
                          {activeChart.caption ? (
                            <span className="text-xs text-[var(--ink-secondary)]">
                              {activeChart.caption}
                            </span>
                          ) : null}
                        </div>
                        {visibleCharts.length > 1 ? (
                          <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                            {activeIdx + 1} / {visibleCharts.length}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {visibleCharts.length > 1 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {visibleCharts.map((chart, idx) => {
                          const selected = idx === activeIdx
                          const tf =
                            chart.timeframe === "custom"
                              ? chart.customTimeframe ?? "TF"
                              : chart.timeframe
                          return (
                            <button
                              key={chart.id}
                              type="button"
                              onClick={() => setActiveIdx(idx)}
                              className={cn(
                                "flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all",
                                selected
                                  ? "border-[var(--ink-primary)] bg-[var(--bg-subtle)]"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] opacity-75 hover:border-[var(--border-strong)] hover:opacity-100"
                              )}
                            >
                              <img
                                src={chart.thumbUrl}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="h-10 w-16 rounded-md object-cover"
                              />
                              <div className="pr-1">
                                <p className="font-mono-num text-[11px] font-semibold text-[var(--ink-primary)]">
                                  {resolveTier(chart.phase)} · {tf}
                                </p>
                                <p className="max-w-[140px] truncate text-[11px] text-[var(--ink-muted)]">
                                  {chart.caption || `Chart ${idx + 1}`}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {visibleCharts.map((chart, idx) => {
                      const tier = resolveTier(chart.phase)
                      const tf =
                        chart.timeframe === "custom" ? chart.customTimeframe ?? "TF" : chart.timeframe
                      return (
                        <figure
                          key={chart.id}
                          className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] transition-colors hover:border-[var(--border-strong)]"
                        >
                          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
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
                              aria-label={`Zoom ${tier} ${tf}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                              <ArrowsOutSimple size={15} aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setLightboxIdx(idx)}
                            className="block w-full overflow-hidden text-left"
                          >
                            <img
                              src={chart.imageUrl}
                              alt={chart.caption ?? `${tier} ${tf}`}
                              loading="lazy"
                              decoding="async"
                              className="aspect-[16/10] w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                            />
                          </button>
                          {chart.caption ? (
                            <figcaption className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
                              {chart.caption}
                            </figcaption>
                          ) : null}
                        </figure>
                      )
                    })}
                  </div>
                )}
              </section>
            ) : null}

            {thesisEntries.length > 0 || data.reviews.length > 0 ? (
              <section className="grid gap-6 lg:grid-cols-12">
                {thesisEntries.length > 0 ? (
                  <div
                    className={cn(
                      "rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6",
                      data.reviews.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
                    )}
                  >
                    <div className="border-b border-[var(--border-subtle)] pb-4">
                      <p className="font-mono-num text-[11px] tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                        SETUP THESIS
                      </p>
                      <h2
                        className="mt-1 text-2xl font-normal text-[var(--ink-primary)]"
                        style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                      >
                        {locale === "id"
                          ? "Narasi & Konfluensi Eksekusi"
                          : "Execution Narrative & Confluence"}
                      </h2>
                    </div>
                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      {thesisEntries.map((entry, idx) => (
                        <article
                          key={entry.index}
                          className={cn(
                            "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5",
                            idx === 0 && thesisEntries.length % 2 === 1 ? "md:col-span-2" : ""
                          )}
                        >
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-phi)]">
                              {entry.index}
                            </span>
                            <h3
                              className="text-lg font-normal text-[var(--ink-primary)]"
                              style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                            >
                              {entry.label}
                            </h3>
                          </div>
                          <div className="mt-2.5">
                            <MarkdownView content={entry.value} />
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                ) : null}

                {data.reviews.length > 0 ? (
                  <div
                    className={cn(
                      "rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6",
                      thesisEntries.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
                    )}
                  >
                    <div className="border-b border-[var(--border-subtle)] pb-4">
                      <p className="font-mono-num text-[11px] tracking-[0.14em] text-[var(--accent-phi)] uppercase">
                        MENTOR EVALUATION
                      </p>
                      <h2
                        className="mt-1 text-2xl font-normal text-[var(--ink-primary)]"
                        style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                      >
                        {locale === "id" ? "Ulasan Mentor ΦARK" : "ΦARK Mentor Review"}
                      </h2>
                    </div>
                    <div className="mt-5 space-y-4">
                      {data.reviews.map((rev) => (
                        <article
                          key={rev.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--ink-primary)]">
                              {rev.mentorName ?? "ΦARK Mentor"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-num text-[11px] font-medium text-[var(--accent-phi)]">
                                {rev.disciplineScore}/5
                              </span>
                              <span className="inline-flex items-center gap-1" aria-hidden="true">
                                {[1, 2, 3, 4, 5].map((dot) => (
                                  <span
                                    key={dot}
                                    className={cn(
                                      "h-1.5 w-1.5 rounded-full",
                                      dot <= rev.disciplineScore
                                        ? "bg-[var(--accent-phi)]"
                                        : "bg-[var(--border-subtle)]"
                                    )}
                                  />
                                ))}
                              </span>
                            </div>
                          </div>
                          <div className="mt-3">
                            <MarkdownView content={rev.feedbackMarkdown} />
                          </div>
                          <p className="mt-3 font-mono-num text-[11px] text-[var(--ink-muted)]">
                            {new Date(rev.createdAt).toLocaleDateString(
                              locale === "id" ? "id-ID" : "en-US",
                              { day: "2-digit", month: "short", year: "numeric" }
                            )}
                          </p>
                        </article>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}

            <footer className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-5">
              <div className="flex items-center gap-3">
                <BrandMark variant="mark" className="h-7 w-7 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    ΦARK · Time & Price Collective
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {locale === "id"
                      ? "Sistem disiplin Time & Price: peta bias, buku eksekusi, dan evaluasi mentor."
                      : "Time & Price discipline system: directional plans, execution ledger, and mentor review."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="secondary" size="sm">
                  <Link to="/">{locale === "id" ? "Pelajari ΦARK" : "Explore ΦARK"}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/auth/register">
                    <span>{locale === "id" ? "Mulai Jurnal Gratis" : "Start Free Journal"}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </footer>
          </BlurFade>
        )}
      </main>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {lightboxChart && lightboxIdx !== null ? (
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Chart full screen zoom"
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduced ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-[80] flex flex-col bg-black/90 p-4 backdrop-blur-xs"
                  onClick={() => setLightboxIdx(null)}
                >
                  <div
                    className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 pb-3 text-white"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono-num text-xs font-semibold text-black">
                        {resolveTier(lightboxChart.phase)}
                      </span>
                      <span className="rounded-md border border-white/25 px-2 py-0.5 font-mono-num text-xs text-white">
                        {lightboxChart.timeframe === "custom"
                          ? lightboxChart.customTimeframe ?? "TF"
                          : lightboxChart.timeframe}
                      </span>
                      <span className="font-mono-num text-xs text-neutral-300">
                        {lightboxIdx + 1} / {visibleCharts.length}
                      </span>
                      {lightboxChart.caption ? (
                        <span className="text-sm text-neutral-200">{lightboxChart.caption}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {visibleCharts.length > 1 ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxIdx((prev) =>
                                prev === null
                                  ? null
                                  : (prev - 1 + visibleCharts.length) % visibleCharts.length
                              )
                            }
                            aria-label="Previous chart"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                          >
                            <CaretLeft size={18} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxIdx((prev) =>
                                prev === null ? null : (prev + 1) % visibleCharts.length
                              )
                            }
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
                    <img
                      src={lightboxChart.imageUrl}
                      alt={lightboxChart.caption ?? "Full resolution chart"}
                      decoding="async"
                      className="max-h-[84dvh] w-auto rounded-lg object-contain"
                    />
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </div>
  )
}
