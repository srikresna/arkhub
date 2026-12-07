import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowCounterClockwise,
  ArrowDownRight,
  ArrowLeft,
  ArrowSquareOut,
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  Check,
  CopySimple,
  DownloadSimple,
  GlobeHemisphereWest,
  HandGrabbing,
  ImageSquare,
  LinkSimple,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Plus,
  ShareNetwork,
  Stack
} from "@phosphor-icons/react"
import { api, type TradeChartRecord } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, ShimmerButton, ShineBorder } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ErrorState,
  Field,
  Input,
  RangeSlider,
  SegmentedTabs,
  SkeletonRows,
  Switch,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"
import {
  computeImageDrawRect,
  computeShareLayout,
  DEFAULT_SLIDE_FRAMING,
  formatPnlMetric,
  formatRMetric,
  formatShortAssetClass,
  getSharePalette,
  renderShareSlideBlob,
  SHARE_FORMATS,
  triggerBlobDownload,
  type ImageFitMode,
  type ShareCardPayload,
  type ShareFormatKey,
  type ShareSlideItem,
  type ShareThemeKey,
  type SlideFraming
} from "../lib/shareCardRenderer"

const SHARE_CARD_FONT = '"Times New Roman", Times, Georgia, serif'

function resolveChartTier(phase: string): "HTF" | "MTF" | "LTF" {
  if (phase === "htf" || phase === "pre_entry") return "HTF"
  if (phase === "ltf" || phase === "post_trade") return "LTF"
  return "MTF"
}

const TIER_ORDER: Record<string, number> = { HTF: 0, MTF: 1, LTF: 2, CHART: 3 }

function mapChartsToSlides(charts: TradeChartRecord[]): ShareSlideItem[] {
  return [...charts]
    .sort((a, b) => {
      const ta = TIER_ORDER[resolveChartTier(a.phase)] ?? 9
      const tb = TIER_ORDER[resolveChartTier(b.phase)] ?? 9
      if (ta !== tb) return ta - tb
      return a.sortOrder - b.sortOrder
    })
    .map((chart) => ({
      id: chart.id,
      imageUrl: chart.imageUrl,
      tier: resolveChartTier(chart.phase),
      timeframe: chart.timeframe === "custom" ? chart.customTimeframe ?? "TF" : chart.timeframe,
      caption: chart.caption,
      naturalWidth: chart.width || 1600,
      naturalHeight: chart.height || 1000
    }))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function JournalSharePage() {
  const { id } = useParams<{ id: string }>()
  const { t, locale, me } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()

  const detailQuery = useQuery({
    queryKey: ["journal", "detail", id],
    queryFn: () => api.journal.get(id!),
    enabled: Boolean(id)
  })

  const [format, setFormat] = useState<ShareFormatKey>("ig_post")
  const [cardTheme, setCardTheme] = useState<ShareThemeKey>("light")
  const [showPnl, setShowPnl] = useState(true)
  const [showNotes, setShowNotes] = useState(true)
  const [showSlideBadge, setShowSlideBadge] = useState(true)
  const [username, setUsername] = useState("")
  const [narrative, setNarrative] = useState("")
  const [confluence, setConfluence] = useState("")
  const [initializedFor, setInitializedFor] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const [localSlides, setLocalSlides] = useState<ShareSlideItem[]>([])
  const [activeSlideIdx, setActiveSlideIdx] = useState(0)
  const [framings, setFramings] = useState<Record<string, SlideFraming>>({})
  const [imgDims, setImgDims] = useState<Record<string, { w: number; h: number }>>({})

  const [exporting, setExporting] = useState<null | "single" | "all" | "copy" | "share">(null)
  const [copiedJustNow, setCopiedJustNow] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const stageWrapRef = useRef<HTMLDivElement>(null)
  const chartFrameRef = useRef<HTMLDivElement>(null)
  const blobUrlsRef = useRef<Set<string>>(new Set())
  const isMountedRef = useRef(true)
  const copyLinkTimerRef = useRef<number | null>(null)
  const copyImgTimerRef = useRef<number | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    baseOffsetX: number
    baseOffsetY: number
  } | null>(null)
  const [stageWidth, setStageWidth] = useState(300)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (copyLinkTimerRef.current !== null) window.clearTimeout(copyLinkTimerRef.current)
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current)
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      blobUrlsRef.current.clear()
    }
  }, [])

  const trade = detailQuery.data?.trade
  const charts = detailQuery.data?.charts ?? []
  const isOwner = Boolean(trade && me?.user.id === trade.userId)
  const publicShare = trade?.metadata?.share
  const publicShareUrl =
    publicShare?.enabled && publicShare.slug && typeof window !== "undefined"
      ? `${window.location.origin}/j/${publicShare.slug}`
      : null

  const updatePublicShare = useMutation({
    mutationFn: (payload: {
      enabled: boolean
      showPnl?: boolean
      showPsychology?: boolean
      showMentorReview?: boolean
      displayHandle?: string
    }) => api.journal.updateShare(id!, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["journal", "detail", id] })
      queryClient.invalidateQueries({ queryKey: ["journal"] })
      notify(
        res.share.enabled
          ? locale === "id"
            ? "Pengaturan link publik disimpan."
            : "Public link settings saved."
          : locale === "id"
            ? "Akses link publik dinonaktifkan."
            : "Public link sharing disabled.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const handleCopyPublicLink = async () => {
    if (!publicShareUrl) return
    try {
      await navigator.clipboard.writeText(publicShareUrl)
      if (!isMountedRef.current) return
      setCopiedLink(true)
      if (copyLinkTimerRef.current !== null) window.clearTimeout(copyLinkTimerRef.current)
      copyLinkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 1800)
      notify(
        locale === "id" ? "Link jurnal publik disalin!" : "Public journal link copied!",
        "success"
      )
    } catch {
      if (!isMountedRef.current) return
      notify(locale === "id" ? "Gagal menyalin link." : "Failed to copy link.", "error")
    }
  }

  useEffect(() => {
    if (!trade || initializedFor === trade.id) return
    const defaultHandle =
      trade.metadata?.share?.displayHandle ||
      me?.user.discordUsername ||
      me?.user.telegramUsername ||
      me?.user.name ||
      ""
    setUsername(defaultHandle)
    setNarrative(trade.metadata?.narrative ?? "")
    setConfluence(trade.metadata?.confluence ?? "")
    setShowPnl(trade.metadata?.share?.showPnl ?? trade.netPnl !== null)
    setInitializedFor(trade.id)
  }, [trade, me, initializedFor])

  const allSlides = useMemo(() => {
    return [...mapChartsToSlides(charts), ...localSlides]
  }, [charts, localSlides])

  useEffect(() => {
    if (activeSlideIdx >= allSlides.length && allSlides.length > 0) {
      setActiveSlideIdx(allSlides.length - 1)
    }
  }, [allSlides.length, activeSlideIdx])

  const activeSlide = allSlides[activeSlideIdx] ?? null
  const activeSlideKey = activeSlide?.id ?? "empty"
  const activeFraming: SlideFraming = framings[activeSlideKey] ?? DEFAULT_SLIDE_FRAMING

  const layout = useMemo(() => computeShareLayout(format, showNotes), [format, showNotes])
  const palette = useMemo(() => getSharePalette(cardTheme), [cardTheme])

  useEffect(() => {
    const el = stageWrapRef.current
    if (!el) return
    const measure = () => {
      const padX = window.innerWidth < 640 ? 24 : 48
      const viewportCap = Math.max(200, window.innerWidth - 56)
      const containerW = Math.max(200, el.clientWidth - padX)
      const maxH = format === "tiktok" ? 660 : 610
      const availW = Math.min(containerW, viewportCap)
      const byWidth = availW / layout.width
      const byHeight = maxH / layout.height
      const scale = Math.min(byWidth, byHeight, 0.56)
      setStageWidth(Math.max(200, Math.round(layout.width * scale)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener("resize", measure)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [layout.width, layout.height, format, trade?.id])

  const stageScale = stageWidth / layout.width
  const stageHeight = Math.round(layout.height * stageScale)

  const updateActiveFraming = useCallback(
    (updater: (prev: SlideFraming) => SlideFraming) => {
      setFramings((prev) => ({
        ...prev,
        [activeSlideKey]: updater(prev[activeSlideKey] ?? DEFAULT_SLIDE_FRAMING)
      }))
    },
    [activeSlideKey]
  )

  useEffect(() => {
    const frameEl = chartFrameRef.current
    if (!frameEl || !activeSlide) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.07 : 0.93
      updateActiveFraming((prev) => ({
        ...prev,
        scale: clamp(Number((prev.scale * factor).toFixed(3)), 0.45, 3.2)
      }))
    }
    frameEl.addEventListener("wheel", onWheel, { passive: false })
    return () => frameEl.removeEventListener("wheel", onWheel)
  }, [activeSlide, updateActiveFraming])

  useEffect(() => {
    if (allSlides.length <= 1) return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      if (e.key === "ArrowLeft") {
        setActiveSlideIdx((prev) => (prev - 1 + allSlides.length) % allSlides.length)
      } else if (e.key === "ArrowRight") {
        setActiveSlideIdx((prev) => (prev + 1) % allSlides.length)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [allSlides.length])

  const handleAddLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const added: ShareSlideItem[] = []
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return
      const url = URL.createObjectURL(file)
      blobUrlsRef.current.add(url)
      added.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        imageUrl: url,
        tier: "CHART",
        timeframe: "CHART",
        caption: file.name,
        naturalWidth: 1600,
        naturalHeight: 1000
      })
    })
    if (added.length === 0) return
    setLocalSlides((prev) => [...prev, ...added])
    setActiveSlideIdx(allSlides.length)
    notify(
      locale === "id"
        ? `${added.length} gambar ditambahkan ke studio share.`
        : `${added.length} image(s) added to share studio.`,
      "success"
    )
  }

  const buildPayload = (slideIdx: number): ShareCardPayload => {
    const slide = allSlides[slideIdx] ?? null
    const key = slide?.id ?? "empty"
    const dims = slide ? imgDims[slide.id] : undefined
    const enrichedSlide = slide
      ? {
          ...slide,
          naturalWidth: dims?.w ?? slide.naturalWidth,
          naturalHeight: dims?.h ?? slide.naturalHeight
        }
      : null
    return {
      format,
      theme: cardTheme,
      username,
      assetClass: trade!.assetClass,
      symbol: trade!.symbol,
      direction: trade!.direction,
      rMultiple: trade!.rMultiple,
      netPnl: trade!.netPnl,
      showPnl,
      showNotes,
      showSlideBadge,
      narrative,
      confluence,
      slideIndex: slideIdx,
      totalSlides: Math.max(allSlides.length, 1),
      slide: enrichedSlide,
      framing: framings[key] ?? DEFAULT_SLIDE_FRAMING
    }
  }

  const getFilename = (slideIdx: number) => {
    const sym = (trade?.symbol ?? "trade").replace(/[^a-zA-Z0-9_-]/g, "")
    const suffix = allSlides.length > 1 ? `-slide-${slideIdx + 1}` : ""
    return `phark-${sym}-${format}${suffix}.png`.toLowerCase()
  }

  const handleDownloadSingle = async () => {
    if (!trade) return
    setExporting("single")
    try {
      const blob = await renderShareSlideBlob(buildPayload(activeSlideIdx))
      if (!isMountedRef.current) return
      triggerBlobDownload(blob, getFilename(activeSlideIdx))
      notify(
        locale === "id" ? "Kartu jurnal PNG berhasil diunduh." : "Journal card PNG downloaded.",
        "success"
      )
    } catch {
      if (!isMountedRef.current) return
      notify(
        locale === "id" ? "Gagal mengekspor gambar PNG." : "Failed to export PNG image.",
        "error"
      )
    } finally {
      if (isMountedRef.current) setExporting(null)
    }
  }

  const handleDownloadAll = async () => {
    if (!trade || allSlides.length === 0) return
    setExporting("all")
    try {
      for (let i = 0; i < allSlides.length; i++) {
        if (!isMountedRef.current) return
        const blob = await renderShareSlideBlob(buildPayload(i))
        if (!isMountedRef.current) return
        triggerBlobDownload(blob, getFilename(i))
        if (i < allSlides.length - 1) {
          await new Promise((r) => window.setTimeout(r, 240))
        }
      }
      if (!isMountedRef.current) return
      notify(
        locale === "id"
          ? `${allSlides.length} halaman PNG berhasil diunduh untuk carousel.`
          : `${allSlides.length} PNG slides downloaded for carousel.`,
        "success"
      )
    } catch {
      if (!isMountedRef.current) return
      notify(
        locale === "id" ? "Gagal mengunduh seluruh halaman." : "Failed to download all slides.",
        "error"
      )
    } finally {
      if (isMountedRef.current) setExporting(null)
    }
  }

  const handleCopyImage = async () => {
    if (!trade) return
    setExporting("copy")
    try {
      const blob = await renderShareSlideBlob(buildPayload(activeSlideIdx))
      if (!isMountedRef.current) return
      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])
        if (!isMountedRef.current) return
        setCopiedJustNow(true)
        if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current)
        copyImgTimerRef.current = window.setTimeout(() => setCopiedJustNow(false), 1800)
        notify(
          locale === "id"
            ? "Gambar tersalin! Tempel langsung ke WhatsApp, Discord, atau Telegram."
            : "Image copied! Paste directly into WhatsApp, Discord, or Telegram.",
          "success"
        )
      } else {
        triggerBlobDownload(blob, getFilename(activeSlideIdx))
        notify(
          locale === "id"
            ? "Browser tidak mendukung salin gambar; PNG otomatis diunduh."
            : "Clipboard image copy unsupported; PNG downloaded instead.",
          "info"
        )
      }
    } catch {
      if (!isMountedRef.current) return
      notify(
        locale === "id" ? "Gagal menyalin gambar ke clipboard." : "Failed to copy image.",
        "error"
      )
    } finally {
      if (isMountedRef.current) setExporting(null)
    }
  }

  const handleNativeShare = async () => {
    if (!trade) return
    setExporting("share")
    try {
      const count = Math.max(allSlides.length, 1)
      const files: File[] = []
      for (let i = 0; i < count; i++) {
        if (!isMountedRef.current) return
        const blob = await renderShareSlideBlob(buildPayload(i))
        files.push(new File([blob], getFilename(i), { type: "image/png" }))
      }
      if (!isMountedRef.current) return

      const shareText = `${trade.symbol} ${formatRMetric(trade.rMultiple)} | ΦARK Trading Journal`

      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files })
      ) {
        await navigator.share({
          title: `ΦARK Journal · ${trade.symbol}`,
          text: shareText,
          files
        })
      } else {
        for (let i = 0; i < files.length; i++) {
          if (!isMountedRef.current) return
          triggerBlobDownload(files[i], files[i].name)
          if (i < files.length - 1) {
            await new Promise((r) => window.setTimeout(r, 220))
          }
        }
        if (!isMountedRef.current) return
        notify(
          locale === "id"
            ? "PNG sudah diunduh! Siap langsung diunggah ke IG, TikTok, atau WhatsApp."
            : "PNG downloaded! Ready to upload directly to IG, TikTok, or WhatsApp.",
          "info"
        )
      }
    } catch (err) {
      if (!isMountedRef.current) return
      if ((err as Error)?.name !== "AbortError") {
        notify(
          locale === "id" ? "Gagal membuka menu bagikan." : "Could not open share dialog.",
          "error"
        )
      }
    } finally {
      if (isMountedRef.current) setExporting(null)
    }
  }

  if (detailQuery.isLoading) {
    return <SkeletonRows rows={5} label={t.common.loading} />
  }

  if (detailQuery.isError || !trade) {
    return (
      <ErrorState
        message={t.common.errorGeneric}
        onRetry={() => detailQuery.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const activeDims = activeSlide ? imgDims[activeSlide.id] : undefined
  const activeImgW = activeDims?.w ?? activeSlide?.naturalWidth ?? 1600
  const activeImgH = activeDims?.h ?? activeSlide?.naturalHeight ?? 1000
  const drawRect = activeSlide
    ? computeImageDrawRect(
        layout.chartBox.w,
        layout.chartBox.h,
        activeImgW,
        activeImgH,
        activeFraming
      )
    : null

  const isLong = trade.direction === "long"
  const dirColor = isLong ? palette.profit : palette.loss
  const dirSoft = isLong ? palette.profitSoft : palette.lossSoft
  const rText = formatRMetric(trade.rMultiple)
  const rColor =
    trade.rMultiple === null ? palette.ink : trade.rMultiple >= 0 ? palette.profit : palette.loss

  return (
    <BlurFade className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/app/journal/${trade.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t.common.back}</span>
          </Link>
          <div>
            <h1 className="phark-heading-sans text-xl font-semibold text-[var(--ink-primary)] sm:text-2xl">
              {locale === "id" ? "Studio Share Jurnal" : "Shareable Journal Studio"}
            </h1>
            <p className="font-mono-num text-xs text-[var(--ink-muted)]">
              {trade.symbol} ·{" "}
              {allSlides.length > 1
                ? locale === "id"
                  ? `${allSlides.length} slide siap ekspor`
                  : `${allSlides.length} slides ready to export`
                : locale === "id"
                  ? "Geser & zoom chart langsung di kanvas"
                  : "Drag & zoom chart directly on canvas"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={exporting !== null}
            onClick={handleCopyImage}
          >
            {copiedJustNow ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <CopySimple size={14} aria-hidden="true" />
            )}
            <span>
              {copiedJustNow
                ? locale === "id"
                  ? "Tersalin"
                  : "Copied"
                : locale === "id"
                  ? "Salin Gambar"
                  : "Copy Image"}
            </span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={exporting !== null}
            onClick={handleNativeShare}
          >
            <ShareNetwork size={14} aria-hidden="true" />
            <span>{locale === "id" ? "Bagikan" : "Share"}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={exporting !== null}
            onClick={handleDownloadSingle}
          >
            <DownloadSimple size={14} aria-hidden="true" />
            <span>
              {exporting === "single"
                ? t.common.loading
                : locale === "id"
                  ? "Unduh PNG"
                  : "Download PNG"}
            </span>
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-7">
          <div
            ref={stageWrapRef}
            className="flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3 sm:p-6"
          >
            <div
              className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] shadow-xl transition-[width,height] duration-200"
              style={{
                width: stageWidth,
                height: stageHeight,
                backgroundColor: palette.bg
              }}
            >
              <div
                style={{
                  width: layout.width,
                  height: layout.height,
                  transform: `scale(${stageScale})`,
                  transformOrigin: "top left",
                  backgroundColor: palette.bg,
                  color: palette.ink,
                  fontFamily: SHARE_CARD_FONT
                }}
                className="relative select-none"
              >
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: -16,
                    top: layout.headerTop - 94,
                    fontSize: 206,
                    lineHeight: 1,
                    color: palette.watermark,
                    fontFamily: SHARE_CARD_FONT,
                    pointerEvents: "none"
                  }}
                >
                  Φ
                </span>

                <div
                  style={{
                    position: "absolute",
                    left: 16,
                    top: layout.headerTop - 10,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    pointerEvents: "none"
                  }}
                >
                  <span
                    style={{
                      fontSize: 88,
                      lineHeight: 0.95,
                      color: palette.ink,
                      fontFamily: SHARE_CARD_FONT
                    }}
                  >
                    ΦARK
                  </span>
                  <div
                    style={{
                      fontSize: 26,
                      lineHeight: 1.15,
                      color: palette.ink,
                      fontFamily: SHARE_CARD_FONT
                    }}
                  >
                    <div>Trading</div>
                    <div>Journal</div>
                  </div>
                </div>

                <div
                  style={{
                    position: "absolute",
                    left: layout.padX,
                    top: layout.chartBox.y - 46,
                    display: "flex",
                    alignItems: "baseline",
                    gap: 10,
                    pointerEvents: "none"
                  }}
                >
                  <span
                    style={{
                      fontSize: 35,
                      lineHeight: 1,
                      color: palette.ink,
                      fontFamily: SHARE_CARD_FONT
                    }}
                  >
                    φ
                  </span>
                  {username.trim() ? (
                    <span
                      style={{
                        fontSize: 25,
                        fontWeight: 400,
                        lineHeight: 1,
                        color: palette.secondary,
                        fontFamily: SHARE_CARD_FONT
                      }}
                    >
                      {username.trim()}
                    </span>
                  ) : null}
                </div>

                <div
                  style={{
                    position: "absolute",
                    left: layout.metricBox.x,
                    top: layout.metricBox.y,
                    width: layout.metricBox.w,
                    height: layout.metricBox.h,
                    borderRadius: 18,
                    border: `2px solid ${palette.border}`,
                    backgroundColor: palette.cardBg,
                    padding: "16px 20px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    pointerEvents: "none"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          letterSpacing: "0.06em",
                          color: palette.muted,
                          fontFamily: SHARE_CARD_FONT
                        }}
                      >
                        {formatShortAssetClass(trade.assetClass)}
                      </span>
                      <span
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 999,
                          backgroundColor: palette.borderStrong
                        }}
                      />
                      <span
                        style={{
                          fontSize: 23,
                          fontWeight: 700,
                          color: palette.ink,
                          fontFamily: SHARE_CARD_FONT
                        }}
                      >
                        {trade.symbol}
                      </span>
                    </div>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        backgroundColor: dirSoft,
                        color: dirColor,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0
                      }}
                    >
                      {isLong ? (
                        <ArrowUpRight size={20} weight="bold" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight size={20} weight="bold" aria-hidden="true" />
                      )}
                    </div>
                  </div>

                  <div style={{ height: 1, backgroundColor: palette.border }} />

                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: 12
                    }}
                  >
                    <span
                      style={{
                        fontSize: 34,
                        fontWeight: 700,
                        lineHeight: 1,
                        color: rColor,
                        fontFamily: SHARE_CARD_FONT
                      }}
                    >
                      {rText}
                    </span>
                    {showPnl && trade.netPnl !== null ? (
                      <span
                        style={{
                          fontSize: 24,
                          fontWeight: 600,
                          lineHeight: 1,
                          color: trade.netPnl >= 0 ? palette.profit : palette.loss,
                          fontFamily: SHARE_CARD_FONT
                        }}
                      >
                        {formatPnlMetric(trade.netPnl)}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div
                  ref={chartFrameRef}
                  onPointerDown={(e) => {
                    if (!activeSlide) return
                    e.currentTarget.setPointerCapture(e.pointerId)
                    setIsDragging(true)
                    dragRef.current = {
                      pointerId: e.pointerId,
                      startX: e.clientX,
                      startY: e.clientY,
                      baseOffsetX: activeFraming.offsetX,
                      baseOffsetY: activeFraming.offsetY
                    }
                  }}
                  onPointerMove={(e) => {
                    const drag = dragRef.current
                    if (!drag || drag.pointerId !== e.pointerId) return
                    const denomW = stageScale * layout.chartBox.w
                    const denomH = stageScale * layout.chartBox.h
                    if (denomW <= 0 || denomH <= 0) return
                    const dx = (e.clientX - drag.startX) / denomW
                    const dy = (e.clientY - drag.startY) / denomH
                    updateActiveFraming((prev) => ({
                      ...prev,
                      offsetX: clamp(drag.baseOffsetX + dx, -1.5, 1.5),
                      offsetY: clamp(drag.baseOffsetY + dy, -1.5, 1.5)
                    }))
                  }}
                  onPointerUp={(e) => {
                    if (dragRef.current?.pointerId === e.pointerId) {
                      dragRef.current = null
                      setIsDragging(false)
                    }
                  }}
                  onPointerCancel={() => {
                    dragRef.current = null
                    setIsDragging(false)
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    handleAddLocalFiles(e.dataTransfer.files)
                  }}
                  style={{
                    position: "absolute",
                    left: layout.chartBox.x,
                    top: layout.chartBox.y,
                    width: layout.chartBox.w,
                    height: layout.chartBox.h,
                    backgroundColor: palette.chartBg,
                    border: `2px solid ${palette.border}`,
                    overflow: "hidden",
                    touchAction: "none",
                    cursor: activeSlide ? (isDragging ? "grabbing" : "grab") : "default"
                  }}
                  className="group"
                >
                  {activeSlide && drawRect ? (
                    <img
                      src={activeSlide.imageUrl}
                      alt={activeSlide.caption ?? `${trade.symbol} chart`}
                      draggable={false}
                      onLoad={(e) => {
                        const img = e.currentTarget
                        if (img.naturalWidth && img.naturalHeight) {
                          setImgDims((prev) => {
                            const existing = prev[activeSlide.id]
                            if (
                              existing &&
                              existing.w === img.naturalWidth &&
                              existing.h === img.naturalHeight
                            ) {
                              return prev
                            }
                            return {
                              ...prev,
                              [activeSlide.id]: {
                                w: img.naturalWidth,
                                h: img.naturalHeight
                              }
                            }
                          })
                        }
                      }}
                      style={{
                        position: "absolute",
                        left: drawRect.x,
                        top: drawRect.y,
                        width: drawRect.w,
                        height: drawRect.h,
                        maxWidth: "none",
                        maxHeight: "none",
                        pointerEvents: "none"
                      }}
                    />
                  ) : (
                    <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-4 p-8 text-center">
                      <ImageSquare size={64} style={{ color: palette.muted }} aria-hidden="true" />
                      <span
                        style={{
                          fontSize: 28,
                          color: palette.secondary,
                          fontFamily: SHARE_CARD_FONT
                        }}
                      >
                        {locale === "id"
                          ? "Belum ada chart di jurnal ini. Klik atau tarik gambar ke sini."
                          : "No charts attached yet. Click or drop a chart screenshot here."}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          handleAddLocalFiles(e.target.files)
                          e.target.value = ""
                        }}
                      />
                    </label>
                  )}

                  {activeSlide && !isDragging ? (
                    <div
                      style={{
                        position: "absolute",
                        top: 18,
                        right: 18,
                        backgroundColor: palette.pillBg,
                        color: palette.pillInk,
                        border: `1.5px solid ${palette.border}`,
                        borderRadius: 10,
                        padding: "7px 14px",
                        fontSize: 15,
                        fontFamily: '"Geist", system-ui, sans-serif',
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        pointerEvents: "none"
                      }}
                      className="opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                    >
                      <HandGrabbing size={18} aria-hidden="true" />
                      <span>
                        {locale === "id"
                          ? "Geser posisi · Scroll zoom"
                          : "Drag to pan · Scroll to zoom"}
                      </span>
                    </div>
                  ) : null}

                  {showSlideBadge && activeSlide ? (
                    <>
                      <div
                        style={{
                          position: "absolute",
                          left: 18,
                          bottom: 18,
                          backgroundColor: palette.pillBg,
                          color: palette.pillInk,
                          border: `1.5px solid ${palette.border}`,
                          borderRadius: 10,
                          padding: "6px 14px",
                          fontSize: 17,
                          fontWeight: 700,
                          fontFamily: SHARE_CARD_FONT,
                          pointerEvents: "none"
                        }}
                      >
                        {activeSlide.timeframe && activeSlide.timeframe !== "CHART"
                          ? `${activeSlide.tier} · ${activeSlide.timeframe}`
                          : activeSlide.tier}
                      </div>
                      {allSlides.length > 1 ? (
                        <div
                          style={{
                            position: "absolute",
                            right: 18,
                            bottom: 18,
                            backgroundColor: palette.pillBg,
                            color: palette.pillInk,
                            border: `1.5px solid ${palette.border}`,
                            borderRadius: 10,
                            padding: "6px 14px",
                            fontSize: 17,
                            fontWeight: 700,
                            fontFamily: SHARE_CARD_FONT,
                            pointerEvents: "none"
                          }}
                        >
                          {activeSlideIdx + 1} / {allSlides.length}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>

                {showNotes ? (
                  <>
                    <div
                      style={{
                        position: "absolute",
                        left: layout.padX,
                        top: layout.narrativeBox.y,
                        height: layout.narrativeBox.h,
                        width: layout.labelColW - 14,
                        display: "flex",
                        alignItems: "center",
                        fontSize: 35,
                        color: palette.ink,
                        fontFamily: SHARE_CARD_FONT,
                        pointerEvents: "none"
                      }}
                    >
                      Narrative
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        left: layout.narrativeBox.x,
                        top: layout.narrativeBox.y,
                        width: layout.narrativeBox.w,
                        height: layout.narrativeBox.h,
                        borderRadius: 14,
                        border: `2px solid ${palette.border}`,
                        backgroundColor: palette.cardBg,
                        padding: "0 18px",
                        display: "flex",
                        alignItems: "center",
                        overflow: "hidden",
                        pointerEvents: "none"
                      }}
                    >
                      <p
                        style={{
                          fontSize: format === "whatsapp" ? 20 : 22,
                          lineHeight: 1.28,
                          color: narrative.trim() ? palette.secondary : palette.muted,
                          fontFamily: SHARE_CARD_FONT,
                          display: "-webkit-box",
                          WebkitLineClamp: layout.narrativeBox.h >= 100 ? 3 : 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden"
                        }}
                      >
                        {narrative.trim() || "-"}
                      </p>
                    </div>

                    <div
                      style={{
                        position: "absolute",
                        left: layout.padX,
                        top: layout.confluenceBox.y,
                        height: layout.confluenceBox.h,
                        width: layout.labelColW - 14,
                        display: "flex",
                        alignItems: "center",
                        fontSize: 35,
                        color: palette.ink,
                        fontFamily: SHARE_CARD_FONT,
                        pointerEvents: "none"
                      }}
                    >
                      Confluence
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        left: layout.confluenceBox.x,
                        top: layout.confluenceBox.y,
                        width: layout.confluenceBox.w,
                        height: layout.confluenceBox.h,
                        borderRadius: 14,
                        border: `2px solid ${palette.border}`,
                        backgroundColor: palette.cardBg,
                        padding: "0 18px",
                        display: "flex",
                        alignItems: "center",
                        overflow: "hidden",
                        pointerEvents: "none"
                      }}
                    >
                      <p
                        style={{
                          fontSize: format === "whatsapp" ? 20 : 22,
                          lineHeight: 1.28,
                          color: confluence.trim() ? palette.secondary : palette.muted,
                          fontFamily: SHARE_CARD_FONT,
                          display: "-webkit-box",
                          WebkitLineClamp: layout.confluenceBox.h >= 100 ? 3 : 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden"
                        }}
                      >
                        {confluence.trim() || "-"}
                      </p>
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {allSlides.length > 1 ? (
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setActiveSlideIdx((prev) => (prev - 1 + allSlides.length) % allSlides.length)
                    }
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <CaretLeft size={15} aria-hidden="true" />
                  </button>
                ) : null}

                {allSlides.map((slide, idx) => {
                  const selected = idx === activeSlideIdx
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                        selected
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                      )}
                    >
                      <img
                        src={slide.imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-5 w-7 rounded object-cover"
                      />
                      <span className="font-mono-num">
                        {idx + 1}. {slide.tier}
                        {slide.timeframe && slide.timeframe !== "CHART"
                          ? ` ${slide.timeframe}`
                          : ""}
                      </span>
                    </button>
                  )
                })}

                {allSlides.length > 1 ? (
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => setActiveSlideIdx((prev) => (prev + 1) % allSlides.length)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <CaretRight size={15} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]">
                <Plus size={14} aria-hidden="true" />
                <span>{locale === "id" ? "Tambah Slide" : "Add Slide"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    handleAddLocalFiles(e.target.files)
                    e.target.value = ""
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-5">
          {isOwner ? (
            <ShineBorder active={Boolean(publicShare?.enabled)} tone="phi" innerClassName="space-y-4 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <GlobeHemisphereWest
                      size={16}
                      className="shrink-0 text-[var(--accent-phi)]"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold tracking-wider text-[var(--ink-primary)] uppercase">
                      {locale === "id" ? "Link Publik Jurnal" : "Public Share Link"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {locale === "id"
                      ? "Tautan publik untuk dossier chart top-down dan tesis eksekusi tanpa login."
                      : "Public link for this top-down chart and thesis dossier without sign-in."}
                  </p>
                </div>
                <Badge tone={publicShare?.enabled ? "profit" : "neutral"}>
                  {publicShare?.enabled
                    ? locale === "id"
                      ? "Publik"
                      : "Public"
                    : locale === "id"
                      ? "Privat"
                      : "Private"}
                </Badge>
              </div>

              <Switch
                checked={Boolean(publicShare?.enabled)}
                disabled={updatePublicShare.isPending}
                onChange={(nextEnabled) =>
                  updatePublicShare.mutate({
                    enabled: nextEnabled,
                    showPnl: showPnl && trade.netPnl !== null,
                    showPsychology: publicShare?.showPsychology ?? false,
                    showMentorReview: publicShare?.showMentorReview ?? true,
                    displayHandle: username.trim() || undefined
                  })
                }
                label={
                  locale === "id"
                    ? "Aktifkan halaman share publik"
                    : "Enable public shareable page"
                }
              />

              {publicShare?.enabled && publicShareUrl ? (
                <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3.5">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3">
                      <LinkSimple
                        size={14}
                        className="shrink-0 text-[var(--ink-muted)]"
                        aria-hidden="true"
                      />
                      <span className="truncate font-mono-num text-xs text-[var(--ink-secondary)]">
                        {publicShareUrl}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleCopyPublicLink}
                    >
                      {copiedLink ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <CopySimple size={14} aria-hidden="true" />
                      )}
                      <span>
                        {copiedLink
                          ? locale === "id"
                            ? "Tersalin"
                            : "Copied"
                          : locale === "id"
                            ? "Salin"
                            : "Copy"}
                      </span>
                    </Button>
                    <a
                      href={publicShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open public journal page"
                      title={locale === "id" ? "Buka halaman publik" : "Open public page"}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]"
                    >
                      <ArrowSquareOut size={15} aria-hidden="true" />
                    </a>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                      <span className="font-mono-num tracking-wider uppercase">
                        {locale === "id"
                          ? "Preview Banner Share (WA · Telegram · X · Discord)"
                          : "Social Link Banner Preview (WA · Telegram · X · Discord)"}
                      </span>
                      <span className="font-mono-num">1200 × 630</span>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0B0B0D]">
                      <img
                        src={`/api/og/journal/${publicShare.slug}.png?v=${publicShare.showPnl ? 1 : 0}-${publicShare.showMentorReview ? 1 : 0}`}
                        alt="Open Graph link preview banner"
                        loading="lazy"
                        decoding="async"
                        className="aspect-[1200/630] w-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <Checkbox
                      checked={Boolean(publicShare.showPnl && trade.netPnl !== null)}
                      disabled={trade.netPnl === null || updatePublicShare.isPending}
                      onChange={(next) => {
                        setShowPnl(next)
                        updatePublicShare.mutate({
                          enabled: true,
                          showPnl: next,
                          showPsychology: publicShare.showPsychology ?? false,
                          showMentorReview: publicShare.showMentorReview ?? true,
                          displayHandle: username.trim() || undefined
                        })
                      }}
                      label={
                        locale === "id"
                          ? "Tampilkan Net P&L di halaman publik"
                          : "Show Net P&L on public page"
                      }
                    />
                    <Checkbox
                      checked={Boolean(publicShare.showPsychology)}
                      disabled={updatePublicShare.isPending}
                      onChange={(next) =>
                        updatePublicShare.mutate({
                          enabled: true,
                          showPnl: publicShare.showPnl ?? false,
                          showPsychology: next,
                          showMentorReview: publicShare.showMentorReview ?? true,
                          displayHandle: username.trim() || undefined
                        })
                      }
                      label={
                        locale === "id"
                          ? "Tampilkan Psikologi & Catatan Pasca-Eksekusi"
                          : "Show Psychology & Post-Execution Notes"
                      }
                    />
                    <Checkbox
                      checked={publicShare.showMentorReview ?? true}
                      disabled={updatePublicShare.isPending}
                      onChange={(next) =>
                        updatePublicShare.mutate({
                          enabled: true,
                          showPnl: publicShare.showPnl ?? false,
                          showPsychology: publicShare.showPsychology ?? false,
                          showMentorReview: next,
                          displayHandle: username.trim() || undefined
                        })
                      }
                      label={
                        locale === "id"
                          ? "Tampilkan Ulasan Mentor (jika ada)"
                          : "Show Mentor Review (if reviewed)"
                      }
                    />
                  </div>
                </div>
              ) : null}
            </ShineBorder>
          ) : null}

          <Card magic className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {locale === "id" ? "Ukuran Kanvas" : "Canvas Format"}
                </span>
                <Badge tone="neutral" className="font-mono-num">
                  {layout.width} × {layout.height}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SHARE_FORMATS.map((preset) => {
                  const active = format === preset.key
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => setFormat(preset.key)}
                      className={cn(
                        "min-w-0 rounded-xl border p-2.5 text-left transition-all duration-150 sm:p-3",
                        active
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">{preset.label}</span>
                        <span
                          className={cn(
                            "font-mono-num text-[10px]",
                            active ? "text-[var(--bg-canvas)]/75" : "text-[var(--ink-muted)]"
                          )}
                        >
                          {preset.ratioLabel}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "mt-1 text-[10px] leading-snug",
                          active ? "text-[var(--bg-canvas)]/75" : "text-[var(--ink-muted)]"
                        )}
                      >
                        {preset.sublabel}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {locale === "id" ? "Tema Kartu" : "Card Theme"}
              </span>
              <SegmentedTabs
                layoutId="share-card-theme"
                compact
                value={cardTheme}
                onChange={setCardTheme}
                options={[
                  { value: "light", label: locale === "id" ? "Terang" : "Light" },
                  { value: "dark", label: locale === "id" ? "Gelap" : "Dark" }
                ]}
              />
            </div>

            {activeSlide ? (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {locale === "id" ? "Posisi & Zoom Chart" : "Chart Framing"}
                  </span>
                  <SegmentedTabs
                    layoutId="share-fit-mode"
                    compact
                    value={activeFraming.fit}
                    onChange={(next: ImageFitMode) =>
                      updateActiveFraming((prev) => ({
                        ...prev,
                        fit: next,
                        offsetX: 0,
                        offsetY: 0,
                        scale: 1
                      }))
                    }
                    options={[
                      { value: "contain", label: locale === "id" ? "Pas (Fit)" : "Fit" },
                      { value: "cover", label: locale === "id" ? "Penuh (Fill)" : "Fill" }
                    ]}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() =>
                      updateActiveFraming((prev) => ({
                        ...prev,
                        scale: clamp(Number((prev.scale - 0.1).toFixed(2)), 0.45, 3.2)
                      }))
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <MagnifyingGlassMinus size={14} aria-hidden="true" />
                  </button>
                  <RangeSlider
                    ariaLabel="Chart zoom scale"
                    min={0.45}
                    max={3.0}
                    step={0.02}
                    value={activeFraming.scale}
                    onChange={(nextScale) =>
                      updateActiveFraming((prev) => ({
                        ...prev,
                        scale: nextScale
                      }))
                    }
                    className="flex-1"
                  />
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      updateActiveFraming((prev) => ({
                        ...prev,
                        scale: clamp(Number((prev.scale + 0.1).toFixed(2)), 0.45, 3.2)
                      }))
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <MagnifyingGlassPlus size={14} aria-hidden="true" />
                  </button>
                  <span className="w-12 text-right font-mono-num text-xs text-[var(--ink-secondary)]">
                    {Math.round(activeFraming.scale * 100)}%
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => updateActiveFraming(() => ({ ...DEFAULT_SLIDE_FRAMING }))}
                  >
                    <ArrowCounterClockwise size={13} aria-hidden="true" />
                    <span>{locale === "id" ? "Reset Posisi" : "Reset Framing"}</span>
                  </Button>
                  {allSlides.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const nextMap: Record<string, SlideFraming> = {}
                        allSlides.forEach((s) => {
                          nextMap[s.id] = { ...activeFraming }
                        })
                        setFramings(nextMap)
                        notify(
                          locale === "id"
                            ? "Pengaturan framing diterapkan ke semua slide."
                            : "Framing applied to all slides.",
                          "info"
                        )
                      }}
                    >
                      <Stack size={13} aria-hidden="true" />
                      <span>{locale === "id" ? "Terapkan ke Semua" : "Apply to All"}</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <Field
                label={locale === "id" ? "Username Member (φ)" : "Member Username (φ)"}
                htmlFor="share-username"
              >
                <Input
                  id="share-username"
                  prefix="φ"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onBlur={() => {
                    if (
                      isOwner &&
                      publicShare?.enabled &&
                      username.trim() !== (publicShare.displayHandle ?? "")
                    ) {
                      updatePublicShare.mutate({
                        enabled: true,
                        showPnl: publicShare.showPnl ?? false,
                        showPsychology: publicShare.showPsychology ?? false,
                        showMentorReview: publicShare.showMentorReview ?? true,
                        displayHandle: username.trim()
                      })
                    }
                  }}
                  placeholder="username"
                />
              </Field>

              <div className="space-y-2.5 pt-1">
                <Checkbox
                  checked={showPnl && trade.netPnl !== null}
                  disabled={trade.netPnl === null}
                  onChange={setShowPnl}
                  label={locale === "id" ? "Tampilkan Net P&L" : "Show Net P&L"}
                  description={
                    trade.netPnl === null
                      ? locale === "id"
                        ? "Net P&L belum tercatat (RR tetap tampil)."
                        : "Net P&L not recorded (RR stays visible)."
                      : locale === "id"
                        ? "Opsional. RR, aset, simbol, dan arah tetap tampil."
                        : "Optional. RR, asset, symbol, and direction stay visible."
                  }
                />
                <Checkbox
                  checked={showSlideBadge}
                  onChange={setShowSlideBadge}
                  label={
                    locale === "id"
                      ? "Tampilkan label TF & nomor halaman"
                      : "Show TF tier & slide counter"
                  }
                />
                <Checkbox
                  checked={showNotes}
                  onChange={setShowNotes}
                  label={
                    locale === "id"
                      ? "Tampilkan Narrative & Confluence"
                      : "Show Narrative & Confluence"
                  }
                />
              </div>
            </div>

            {showNotes ? (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <Field label="Narrative" htmlFor="share-narrative">
                  <Textarea
                    id="share-narrative"
                    value={narrative}
                    onChange={(e) => setNarrative(e.target.value)}
                    className="min-h-[68px]"
                    placeholder={
                      locale === "id"
                        ? "Ringkas narasi struktur & likuiditas..."
                        : "Summarize structure & liquidity narrative..."
                    }
                  />
                </Field>
                <Field label="Confluence" htmlFor="share-confluence">
                  <Textarea
                    id="share-confluence"
                    value={confluence}
                    onChange={(e) => setConfluence(e.target.value)}
                    className="min-h-[68px]"
                    placeholder={
                      locale === "id"
                        ? "Ringkas konfluensi entry..."
                        : "Summarize entry confluences..."
                    }
                  />
                </Field>
              </div>
            ) : null}

            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              {allSlides.length > 1 ? (
                <ShimmerButton
                  type="button"
                  className="w-full"
                  disabled={exporting !== null}
                  onClick={handleDownloadAll}
                >
                  <Stack size={16} aria-hidden="true" />
                  <span>
                    {exporting === "all"
                      ? t.common.loading
                      : locale === "id"
                        ? `Unduh Semua Halaman (${allSlides.length} PNG)`
                        : `Download All Slides (${allSlides.length} PNG)`}
                  </span>
                </ShimmerButton>
              ) : (
                <ShimmerButton
                  type="button"
                  className="w-full"
                  disabled={exporting !== null}
                  onClick={handleDownloadSingle}
                >
                  <DownloadSimple size={16} aria-hidden="true" />
                  <span>
                    {exporting === "single"
                      ? t.common.loading
                      : locale === "id"
                        ? "Unduh Kartu PNG"
                        : "Download PNG Card"}
                  </span>
                </ShimmerButton>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={exporting !== null}
                  onClick={handleCopyImage}
                >
                  {copiedJustNow ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <CopySimple size={15} aria-hidden="true" />
                  )}
                  <span>
                    {copiedJustNow
                      ? locale === "id"
                        ? "Tersalin"
                        : "Copied"
                      : locale === "id"
                        ? "Salin (WA / DC)"
                        : "Copy Image"}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={exporting !== null}
                  onClick={handleNativeShare}
                >
                  <ShareNetwork size={15} aria-hidden="true" />
                  <span>{locale === "id" ? "Share IG / TT / WA" : "Share Social"}</span>
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </BlurFade>
  )
}
