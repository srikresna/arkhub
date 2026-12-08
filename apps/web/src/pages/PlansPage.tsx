import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardPaste,
  Clock,
  Edit3,
  Globe,
  History,
  Minus,
  PauseCircle,
  Plus,
  Trash2,
  Upload,
  X,
  XCircle
} from "lucide-react"
import {
  formatPeriodKeyLabel,
  getCurrentPeriodKey,
  shiftPeriodKey,
  type AssetClass,
  type PlanBias,
  type PlanChartItem,
  type PlanPeriodType,
  type PlanReviewOutcome
} from "@phark/shared"
import { api, ApiError, type TradingPlanRecord } from "../lib/api"
import { useApp } from "../lib/context"
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  SkeletonRows,
  Textarea
} from "../components/ui/Primitives"
import {
  BlurFade,
  MagicCard,
  MagicPageHeader,
  MagicStatCard,
  NumberTicker,
  ShimmerButton
} from "../components/magic/MagicPrimitives"
import { KillzoneNewsStrip } from "../components/KillzoneNewsStrip"
import {
  PlanBeforeAfterGallery,
  PlanChartLightbox,
  extractSnapshotCharts,
  type PlanLightboxState
} from "../components/PlanBeforeAfterGallery"
import { ChartAnnotatorModal } from "../components/journal/ChartAnnotatorModal"
import { useToast } from "../components/ui/Toast"

const SYMBOL_PRESETS: Record<AssetClass, string[]> = {
  indices: ["NQ1!", "ES1!", "YM1!", "NAS100"],
  commodities: ["GC1!", "XAUUSD", "CL1!", "SI1!"],
  forex: ["6E1!", "6B1!", "EURUSD", "GBPUSD"],
  crypto: ["BTCUSDT.P", "ETHUSDT.P", "SOLUSDT.P"]
}

function BiasBadge({ bias }: { bias: PlanBias }) {
  if (bias === "bullish") {
    return (
      <Badge tone="profit" className="gap-1">
        <ArrowUpRight className="h-3 w-3" />
        Bullish
      </Badge>
    )
  }
  if (bias === "bearish") {
    return (
      <Badge tone="loss" className="gap-1">
        <ArrowDownRight className="h-3 w-3" />
        Bearish
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="gap-1">
      <Minus className="h-3 w-3" />
      Neutral
    </Badge>
  )
}

function OutcomeBadge({ outcome, isId }: { outcome: PlanReviewOutcome; isId: boolean }) {
  if (outcome === "valid") {
    return (
      <Badge tone="profit" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        {isId ? "Valid · Sesuai Plan" : "Valid · On Plan"}
      </Badge>
    )
  }
  if (outcome === "invalidated") {
    return (
      <Badge tone="loss" className="gap-1">
        <XCircle className="h-3 w-3" />
        {isId ? "Invalidated · Salah" : "Invalidated"}
      </Badge>
    )
  }
  if (outcome === "no_trade") {
    return (
      <Badge tone="phi" className="gap-1">
        <PauseCircle className="h-3 w-3" />
        {isId ? "No Trade · Disiplin" : "No Trade · Disciplined"}
      </Badge>
    )
  }
  return (
    <Badge tone="neutral" className="gap-1">
      <Clock className="h-3 w-3" />
      {isId ? "Menunggu Review" : "Pending Review"}
    </Badge>
  )
}

function PlanChartUploader({
  charts,
  onRemove,
  onAnnotate,
  onFiles,
  uploading,
  isId,
  fileRef,
  buttonLabel
}: {
  charts: PlanChartItem[]
  onRemove: (idx: number) => void
  onAnnotate?: (idx: number) => void
  onFiles: (files: File[]) => void
  uploading: boolean
  isId: boolean
  fileRef: React.RefObject<HTMLInputElement | null>
  buttonLabel: string
}) {
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const dropped = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"))
    if (dropped.length > 0) onFiles(dropped)
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"))
          if (picked.length > 0) onFiles(picked)
          e.target.value = ""
        }}
      />
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!uploading && charts.length < 4) fileRef.current?.click()
        }}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !uploading && charts.length < 4) {
            e.preventDefault()
            fileRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          if (!dragging) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors ${
          dragging
            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/50"
            : "border-[var(--border-strong)] bg-[var(--bg-canvas)]/70 hover:border-[var(--ink-primary)]/40 hover:bg-[var(--bg-canvas)]"
        } ${uploading || charts.length >= 4 ? "pointer-events-none opacity-60" : ""}`}
      >
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
          {uploading ? (
            <Upload className="h-3.5 w-3.5 animate-pulse text-[var(--accent-phi)]" />
          ) : (
            <ClipboardPaste className="h-3.5 w-3.5 text-[var(--accent-phi)]" />
          )}
          <span>
            {uploading
              ? isId
                ? "Mengoptimasi & mengunggah chart..."
                : "Optimizing & uploading chart..."
              : charts.length >= 4
                ? isId
                  ? "Maksimal 4 chart tercapai"
                  : "Maximum 4 charts reached"
                : isId
                  ? "Paste dengan Ctrl+V, tarik file, atau klik untuk memilih"
                  : "Paste with Ctrl+V, drag & drop, or click to select"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
          <span className="font-mono-num rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
            Ctrl + V
          </span>
          <span>·</span>
          <span>{buttonLabel}</span>
          <span>·</span>
          <span className="font-mono-num">{charts.length}/4</span>
        </div>
      </div>

      {charts.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {charts.map((c, idx) => (
            <div key={`${c.imageUrl}-${idx}`} className="relative">
              <img
                src={c.thumbUrl || c.imageUrl}
                alt="Uploaded chart"
                loading="lazy"
                decoding="async"
                className="h-18 w-28 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
              {onAnnotate ? (
                <button
                  type="button"
                  aria-label="Markup chart"
                  title={isId ? "Markup panah Entry / SL / TP / Zona" : "Markup Entry / SL / TP / Zone"}
                  onClick={(e) => {
                    e.stopPropagation()
                    onAnnotate(idx)
                  }}
                  className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded bg-[#0b0b0d]/85 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-[var(--accent-phi)] hover:text-[#0b0b0d]"
                >
                  <Edit3 className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Markup</span>
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Remove chart"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(idx)
                }}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function PlansPage() {
  const { locale } = useApp()
  const { notify } = useToast()
  const isId = locale === "id"
  const queryClient = useQueryClient()

  const [periodType, setPeriodType] = useState<PlanPeriodType>("daily")
  const [periodKey, setPeriodKey] = useState<string>(() => getCurrentPeriodKey("daily"))
  const [symbolFilter, setSymbolFilter] = useState("")
  const [expandedChangelog, setExpandedChangelog] = useState<Record<string, boolean>>({})
  const [lightboxState, setLightboxState] = useState<PlanLightboxState | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [newAssetClass, setNewAssetClass] = useState<AssetClass>("indices")
  const [newSymbol, setNewSymbol] = useState("NQ1!")
  const [newBias, setNewBias] = useState<PlanBias>("bullish")
  const [newNarrative, setNewNarrative] = useState("")
  const [newKeyLevels, setNewKeyLevels] = useState("")
  const [newInvalidation, setNewInvalidation] = useState("")
  const [newTrigger, setNewTrigger] = useState("")
  const [newParentId, setNewParentId] = useState("")
  const [newCharts, setNewCharts] = useState<PlanChartItem[]>([])
  const [createError, setCreateError] = useState<string | null>(null)

  const [reviseTarget, setReviseTarget] = useState<TradingPlanRecord | null>(null)
  const [reviseReason, setReviseReason] = useState("")
  const [reviseBias, setReviseBias] = useState<PlanBias>("bullish")
  const [reviseNarrative, setReviseNarrative] = useState("")
  const [reviseKeyLevels, setReviseKeyLevels] = useState("")
  const [reviseInvalidation, setReviseInvalidation] = useState("")
  const [reviseTrigger, setReviseTrigger] = useState("")
  const [reviseCharts, setReviseCharts] = useState<PlanChartItem[]>([])
  const [reviseError, setReviseError] = useState<string | null>(null)

  const [reviewTarget, setReviewTarget] = useState<TradingPlanRecord | null>(null)
  const [reviewOutcome, setReviewOutcome] = useState<Exclude<PlanReviewOutcome, "pending">>("valid")
  const [reviewNotes, setReviewNotes] = useState("")
  const [reviewBeforeCharts, setReviewBeforeCharts] = useState<PlanChartItem[]>([])
  const [reviewCharts, setReviewCharts] = useState<PlanChartItem[]>([])
  const [reviewPasteSlot, setReviewPasteSlot] = useState<"before" | "after">("after")
  const [reviewError, setReviewError] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<TradingPlanRecord | null>(null)
  const [uploadingCharts, setUploadingCharts] = useState(false)
  const [annotatingChart, setAnnotatingChart] = useState<{
    slot: "create" | "revise" | "reviewBefore" | "reviewAfter"
    index: number
    imageUrl: string
  } | null>(null)
  const [savingAnnotation, setSavingAnnotation] = useState(false)

  const createFileRef = useRef<HTMLInputElement | null>(null)
  const reviseFileRef = useRef<HTMLInputElement | null>(null)
  const reviewBeforeFileRef = useRef<HTMLInputElement | null>(null)
  const reviewFileRef = useRef<HTMLInputElement | null>(null)

  const allPlansQuery = useQuery({
    queryKey: ["plans", "mine"],
    queryFn: () => api.plans.mine()
  })

  const handlePeriodTypeChange = (nextType: PlanPeriodType) => {
    setPeriodType(nextType)
    setPeriodKey(getCurrentPeriodKey(nextType))
  }

  const allPlans = useMemo(() => allPlansQuery.data?.plans ?? [], [allPlansQuery.data?.plans])
  const parentOptions = useMemo(
    () => allPlansQuery.data?.parentOptions ?? [],
    [allPlansQuery.data?.parentOptions]
  )

  const planById = useMemo(() => {
    const map = new Map<string, TradingPlanRecord>()
    for (const p of allPlans) {
      map.set(p.id, p)
    }
    return map
  }, [allPlans])

  const filteredPlans = useMemo(() => {
    const q = symbolFilter.trim().toUpperCase()
    return allPlans.filter((p) => {
      if (p.periodType !== periodType) return false
      if (p.periodKey !== periodKey) return false
      if (q && !p.symbol.toUpperCase().includes(q)) return false
      return true
    })
  }, [allPlans, periodType, periodKey, symbolFilter])

  const stats = useMemo(() => {
    let valid = 0
    let invalidated = 0
    let noTrade = 0
    let revisions = 0
    for (const p of allPlans) {
      if (p.reviewOutcome === "valid") valid += 1
      else if (p.reviewOutcome === "invalidated") invalidated += 1
      else if (p.reviewOutcome === "no_trade") noTrade += 1
      revisions += p.revisions.length
    }
    const denom = valid + invalidated
    return {
      periodCount: filteredPlans.length,
      accuracyPct: denom > 0 ? Math.round((valid / denom) * 100) : null,
      valid,
      invalidated,
      noTrade,
      revisions
    }
  }, [allPlans, filteredPlans.length])

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["plans"] })
    queryClient.invalidateQueries({ queryKey: ["gamification"] })
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
  }

  const createMutation = useMutation({
    mutationFn: () =>
      api.plans.create({
        periodType,
        periodKey,
        assetClass: newAssetClass,
        symbol: newSymbol.trim().toUpperCase(),
        bias: newBias,
        narrative: newNarrative.trim(),
        keyLevels: newKeyLevels.trim() || null,
        invalidation: newInvalidation.trim() || null,
        executionTrigger: newTrigger.trim() || null,
        parentPlanId: newParentId || null,
        charts: newCharts
      }),
    onSuccess: () => {
      invalidateAll()
      setCreateOpen(false)
      setNewNarrative("")
      setNewKeyLevels("")
      setNewInvalidation("")
      setNewTrigger("")
      setNewParentId("")
      setNewCharts([])
      setCreateError(null)
    },
    onError: (err: Error) => setCreateError(err.message)
  })

  const reviseMutation = useMutation({
    mutationFn: () => {
      if (!reviseTarget) throw new Error("Missing plan")
      return api.plans.revise(reviseTarget.id, {
        reason: reviseReason.trim(),
        bias: reviseBias,
        narrative: reviseNarrative.trim(),
        keyLevels: reviseKeyLevels.trim() || null,
        invalidation: reviseInvalidation.trim() || null,
        executionTrigger: reviseTrigger.trim() || null,
        charts: reviseCharts
      })
    },
    onSuccess: (res) => {
      invalidateAll()
      setExpandedChangelog((prev) => ({ ...prev, [res.plan.id]: true }))
      setReviseTarget(null)
      setReviseReason("")
      setReviseError(null)
    },
    onError: (err: Error) => setReviseError(err.message)
  })

  const reviewMutation = useMutation({
    mutationFn: () => {
      if (!reviewTarget) throw new Error("Missing plan")
      return api.plans.review(reviewTarget.id, {
        reviewOutcome,
        reviewNotes: reviewNotes.trim() || null,
        beforeCharts:
          reviewTarget.charts.length === 0 && reviewBeforeCharts.length > 0
            ? reviewBeforeCharts
            : undefined,
        afterCharts: reviewCharts
      })
    },
    onSuccess: () => {
      invalidateAll()
      setReviewTarget(null)
      setReviewNotes("")
      setReviewBeforeCharts([])
      setReviewCharts([])
      setReviewPasteSlot("after")
      setReviewError(null)
    },
    onError: (err: Error) => setReviewError(err.message)
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.plans.delete(id),
    onSuccess: () => {
      invalidateAll()
      setDeleteTarget(null)
    }
  })

  const uploadChartFiles = useCallback(
    async (
      files: File[],
      setter: React.Dispatch<React.SetStateAction<PlanChartItem[]>>,
      currentCount: number,
      fromPaste = false
    ) => {
      const imageFiles = files.filter((f) => f.type.startsWith("image/"))
      if (imageFiles.length === 0) return
      const remaining = Math.max(0, 4 - currentCount)
      if (remaining === 0) {
        notify(
          isId ? "Maksimal 4 chart per plan." : "Maximum 4 charts per plan.",
          "info"
        )
        return
      }
      setUploadingCharts(true)
      try {
        const uploaded = await api.media.uploadCharts(imageFiles.slice(0, remaining))
        setter((prev) =>
          [
            ...prev,
            ...uploaded.charts.map((c) => ({
              imageUrl: c.imageUrl,
              thumbUrl: c.thumbUrl,
              width: c.width,
              height: c.height
            }))
          ].slice(0, 4)
        )
        notify(
          fromPaste
            ? isId
              ? `${uploaded.charts.length} chart ditempel via Ctrl+V & dioptimasi ke WebP.`
              : `${uploaded.charts.length} chart(s) pasted via Ctrl+V & optimized to WebP.`
            : isId
              ? `${uploaded.charts.length} chart dioptimasi ke WebP.`
              : `${uploaded.charts.length} chart(s) optimized to WebP.`,
          "success"
        )
      } catch {
        notify(
          isId ? "Gagal mengunggah screenshot chart." : "Failed to upload chart screenshot.",
          "error"
        )
      } finally {
        setUploadingCharts(false)
      }
    },
    [isId, notify]
  )

  const handleSaveAnnotation = useCallback(
    async (file: File) => {
      const target = annotatingChart
      if (!target) return
      setSavingAnnotation(true)
      try {
        const res = await api.media.uploadCharts([file])
        const uploaded = res.charts[0]
        if (!uploaded) {
          throw new Error(
            isId ? "Server tidak mengembalikan chart anotasi." : "Annotated chart upload failed."
          )
        }
        const applyUpdate = (prev: PlanChartItem[]) =>
          prev.map((item, idx) =>
            idx === target.index
              ? {
                  ...item,
                  imageUrl: uploaded.imageUrl,
                  thumbUrl: uploaded.thumbUrl,
                  width: uploaded.width,
                  height: uploaded.height
                }
              : item
          )
        if (target.slot === "create") setNewCharts(applyUpdate)
        else if (target.slot === "revise") setReviseCharts(applyUpdate)
        else if (target.slot === "reviewBefore") setReviewBeforeCharts(applyUpdate)
        else setReviewCharts(applyUpdate)

        setAnnotatingChart(null)
        notify(
          isId ? "Markup chart berhasil disimpan." : "Chart markup saved.",
          "success"
        )
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : isId
              ? "Gagal menyimpan markup chart."
              : "Failed to save chart markup."
        notify(msg, "error")
        throw err
      } finally {
        setSavingAnnotation(false)
      }
    },
    [annotatingChart, isId, notify]
  )

  useEffect(() => {
    const hasOpenModal = createOpen || Boolean(reviseTarget) || Boolean(reviewTarget)
    if (!hasOpenModal || annotatingChart) return

    const onWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pastedImages: File[] = []
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const f = item.getAsFile()
          if (f) pastedImages.push(f)
        }
      }
      if (pastedImages.length === 0) return
      e.preventDefault()

      if (reviewTarget) {
        if (reviewPasteSlot === "before" && reviewTarget.charts.length === 0) {
          void uploadChartFiles(pastedImages, setReviewBeforeCharts, reviewBeforeCharts.length, true)
        } else {
          void uploadChartFiles(pastedImages, setReviewCharts, reviewCharts.length, true)
        }
      } else if (reviseTarget) {
        void uploadChartFiles(pastedImages, setReviseCharts, reviseCharts.length, true)
      } else if (createOpen) {
        void uploadChartFiles(pastedImages, setNewCharts, newCharts.length, true)
      }
    }

    window.addEventListener("paste", onWindowPaste)
    return () => window.removeEventListener("paste", onWindowPaste)
  }, [
    createOpen,
    reviseTarget,
    reviewTarget,
    reviewPasteSlot,
    newCharts.length,
    reviseCharts.length,
    reviewBeforeCharts.length,
    reviewCharts.length,
    annotatingChart,
    uploadChartFiles
  ])

  const openReviseModal = (plan: TradingPlanRecord) => {
    setReviseTarget(plan)
    setReviseReason("")
    setReviseBias(plan.bias)
    setReviseNarrative(plan.narrative)
    setReviseKeyLevels(plan.keyLevels ?? "")
    setReviseInvalidation(plan.invalidation ?? "")
    setReviseTrigger(plan.executionTrigger ?? "")
    setReviseCharts(plan.charts ?? [])
    setReviseError(null)
  }

  const openReviewModal = (plan: TradingPlanRecord, focusBefore = false) => {
    setReviewTarget(plan)
    setReviewOutcome(plan.reviewOutcome === "pending" ? "valid" : plan.reviewOutcome)
    setReviewNotes(plan.reviewNotes ?? "")
    setReviewBeforeCharts(plan.charts ?? [])
    setReviewCharts(plan.afterCharts ?? [])
    setReviewPasteSlot(focusBefore && plan.charts.length === 0 ? "before" : "after")
    setReviewError(null)
  }

  const currentPeriodKey = useMemo(() => getCurrentPeriodKey(periodType), [periodType])
  const isCurrent = periodKey === currentPeriodKey

  const matchingParentOptions = useMemo(
    () =>
      parentOptions
        .filter((opt) => {
          if (periodType === "daily") return opt.periodType === "weekly"
          if (periodType === "weekly") return opt.periodType === "monthly"
          return false
        })
        .map((opt) => ({
          value: opt.id,
          label: `${opt.symbol} · ${opt.bias.toUpperCase()} (${opt.periodKey})`
        })),
    [parentOptions, periodType]
  )

  return (
    <div className="space-y-6">
      <BlurFade delay={0.02}>
        <MagicPageHeader
          eyebrow="ΦARK · TOP-DOWN BLUEPRINT"
          title={isId ? "Trading Plan" : "Trading Plans"}
          description={
            isId
              ? "Peta bias bulanan, mingguan, dan harian sebelum pasar terbuka."
              : "Monthly, weekly, and daily directional bias mapped before the session opens."
          }
          actions={
            <>
              <Link
                to="/app/community-plans"
                className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{isId ? "Plan Komunitas" : "Community Plans"}</span>
              </Link>
              <ShimmerButton
                type="button"
                size="sm"
                onClick={() => {
                  setCreateError(null)
                  setCreateOpen(true)
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {isId ? "Buat Plan Baru" : "New Plan"}
              </ShimmerButton>
            </>
          }
        />
      </BlurFade>

      <BlurFade delay={0.04}>
        <KillzoneNewsStrip />
      </BlurFade>

      <BlurFade delay={0.06}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MagicStatCard
            label={isId ? "Plan Periode Ini" : "Plans This Period"}
            value={<NumberTicker value={stats.periodCount} decimals={0} />}
            sublabel={formatPeriodKeyLabel(periodType, periodKey, locale)}
            icon={<Calendar className="h-4 w-4" />}
            tone="ink"
          />
          <MagicStatCard
            label={isId ? "Akurasi Plan" : "Plan Accuracy"}
            value={
              stats.accuracyPct !== null ? (
                <NumberTicker value={stats.accuracyPct} decimals={0} suffix="%" />
              ) : (
                <span className="font-mono-num text-[var(--ink-muted)]">-</span>
              )
            }
            sublabel={`${stats.valid} Valid · ${stats.invalidated} Invalidated`}
            icon={<CheckCircle2 className="h-4 w-4 text-[var(--semantic-profit)]" />}
            tone="profit"
          />
          <MagicStatCard
            label={isId ? "Hari No Trade Disiplin" : "Disciplined No-Trade Days"}
            value={<NumberTicker value={stats.noTrade} decimals={0} />}
            sublabel={isId ? "Streak dan modal terjaga" : "Streak and capital intact"}
            icon={<PauseCircle className="h-4 w-4 text-[var(--accent-phi)]" />}
            tone="phi"
          />
          <MagicStatCard
            label={isId ? "Revisi Terdokumentasi" : "Documented Revisions"}
            value={<NumberTicker value={stats.revisions} decimals={0} />}
            sublabel={isId ? "Jejak adaptasi struktur" : "Structure adaptation log"}
            icon={<History className="h-4 w-4" />}
            tone="ink"
          />
        </div>
      </BlurFade>

      <BlurFade delay={0.1}>
        <MagicCard className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs<PlanPeriodType>
              layoutId="plans-period-tabs"
              value={periodType}
              onChange={handlePeriodTypeChange}
              ariaLabel="Plan timeframe"
              options={[
                { value: "daily", label: isId ? "Daily Plan" : "Daily" },
                { value: "weekly", label: isId ? "Weekly Plan" : "Weekly" },
                { value: "monthly", label: isId ? "Monthly Plan" : "Monthly" }
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  aria-label="Previous period"
                  onClick={() => setPeriodKey((prev) => shiftPeriodKey(periodType, prev, -1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="font-mono-num min-w-[140px] px-2 text-center text-xs font-medium text-[var(--ink-primary)]">
                  {formatPeriodKeyLabel(periodType, periodKey, locale)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  aria-label="Next period"
                  onClick={() => setPeriodKey((prev) => shiftPeriodKey(periodType, prev, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              {!isCurrent ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPeriodKey(currentPeriodKey)}
                >
                  {isId ? "Periode Ini" : "Current"}
                </Button>
              ) : null}
              <Input
                value={symbolFilter}
                onChange={(e) => setSymbolFilter(e.target.value)}
                placeholder={isId ? "Filter simbol..." : "Filter symbol..."}
                className="h-9 w-36 text-xs"
              />
            </div>
          </div>
        </MagicCard>
      </BlurFade>

      {allPlansQuery.isLoading ? (
        <SkeletonRows rows={3} label="Loading plans" />
      ) : allPlansQuery.isError ? (
        <ErrorState
          message={(allPlansQuery.error as Error).message}
          onRetry={() => allPlansQuery.refetch()}
          retryLabel={isId ? "Coba Lagi" : "Retry"}
        />
      ) : filteredPlans.length === 0 ? (
        <BlurFade delay={0.14}>
          <EmptyState
            title={
              isId
                ? `Belum ada ${periodType === "daily" ? "Daily" : periodType === "weekly" ? "Weekly" : "Monthly"} Plan untuk periode ini`
                : `No ${periodType} plans for this period yet`
            }
            description={
              isId
                ? "Tetapkan bias, key levels, invalidation, dan trigger sebelum sesi dimulai. Plan yang terbit membuka pandangan kolektif desk periode ini."
                : "Map bias, key levels, invalidation, and trigger before price moves. Publishing opens this period's collective desk bias."
            }
            action={
              <ShimmerButton
                type="button"
                size="sm"
                onClick={() => {
                  setCreateError(null)
                  setCreateOpen(true)
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {isId ? "Buat Plan Pertama" : "Create First Plan"}
              </ShimmerButton>
            }
          />
        </BlurFade>
      ) : (
        <div className="space-y-4">
          {filteredPlans.map((plan, index) => {
            const tone =
              plan.reviewOutcome === "valid"
                ? "profit"
                : plan.reviewOutcome === "invalidated"
                  ? "loss"
                  : plan.reviewOutcome === "no_trade"
                    ? "phi"
                    : "ink"
            const showChangelog = Boolean(expandedChangelog[plan.id])
            const parentPlan = plan.parentPlanId ? (planById.get(plan.parentPlanId) ?? null) : null

            return (
              <BlurFade key={plan.id} delay={0.12 + index * 0.04}>
                <MagicCard gradientTone={tone} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xl font-semibold text-[var(--ink-primary)]">
                          {plan.symbol}
                        </span>
                        <Badge tone="neutral">{plan.assetClass.toUpperCase()}</Badge>
                        <BiasBadge bias={plan.bias} />
                        <Badge tone={plan.version > 1 ? "phi" : "neutral"} className="font-mono-num">
                          v{plan.version}
                        </Badge>
                        <OutcomeBadge outcome={plan.reviewOutcome} isId={isId} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-muted)]">
                        <span className="font-mono-num">
                          {formatPeriodKeyLabel(plan.periodType, plan.periodKey, locale)}
                        </span>
                        {parentPlan ? (
                          <span>
                            {isId ? "Selaras dengan" : "Aligned with"}{" "}
                            <strong className="text-[var(--ink-secondary)]">
                              {parentPlan.periodType.toUpperCase()} {parentPlan.symbol} ({parentPlan.bias})
                            </strong>
                          </span>
                        ) : null}
                        {plan.linkedTradeCount ? (
                          <span className="font-mono-num text-[var(--accent-phi)]">
                            {plan.linkedTradeCount} {isId ? "jurnal terhubung" : "linked trades"}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => openReviseModal(plan)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isId ? "Revisi Plan" : "Revise"}
                      </Button>
                      <Button
                        type="button"
                        variant={plan.reviewOutcome === "pending" ? "primary" : "secondary"}
                        size="sm"
                        className="gap-1.5"
                        onClick={() => openReviewModal(plan)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {plan.reviewOutcome === "pending"
                          ? isId
                            ? "After-Day Review"
                            : "Review Outcome"
                          : isId
                            ? "Edit Review"
                            : "Edit Review"}
                      </Button>
                      <Link
                        to={`/app/journal/new?symbol=${encodeURIComponent(plan.symbol)}&planId=${encodeURIComponent(plan.id)}`}
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{isId ? "Catat Jurnal" : "Log Trade"}</span>
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2 text-[var(--ink-muted)] hover:text-[var(--semantic-loss)]"
                        aria-label="Delete plan"
                        onClick={() => setDeleteTarget(plan)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 lg:grid-cols-12">
                    <div className="space-y-3 lg:col-span-7">
                      <div>
                        <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                          {isId ? "Narasi & Skenario Utama" : "Narrative & Primary Thesis"}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-primary)]">
                          {plan.narrative}
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                          <p className="font-mono-num text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                            Key Levels / POI
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                            {plan.keyLevels || "-"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                          <p className="font-mono-num text-[10px] font-semibold tracking-[0.1em] text-[var(--semantic-loss)] uppercase">
                            Invalidation
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                            {plan.invalidation || "-"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                          <p className="font-mono-num text-[10px] font-semibold tracking-[0.1em] text-[var(--accent-phi)] uppercase">
                            Execution Trigger
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                            {plan.executionTrigger || "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <PlanBeforeAfterGallery
                        symbol={plan.symbol}
                        beforeCharts={plan.charts}
                        afterCharts={plan.afterCharts}
                        isReviewed={plan.reviewOutcome !== "pending"}
                        isId={isId}
                        onOpenLightbox={setLightboxState}
                        onAttachBefore={
                          plan.reviewOutcome !== "pending"
                            ? () => openReviewModal(plan, true)
                            : () => openReviseModal(plan)
                        }
                      />
                    </div>
                  </div>

                  {plan.reviewOutcome !== "pending" ? (
                    <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono-num text-[10px] font-semibold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                          {isId ? "Catatan After-Period Review" : "After-Period Review Notes"}
                        </p>
                        {plan.reviewedAt ? (
                          <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                            {new Date(plan.reviewedAt).toLocaleString(isId ? "id-ID" : "en-US", {
                              dateStyle: "medium",
                              timeStyle: "short"
                            })}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-primary)]">
                        {plan.reviewNotes ||
                          (plan.reviewOutcome === "no_trade"
                            ? isId
                              ? "Harga tidak memberi konfirmasi sesuai plan. Disiplin menjaga tidak ada entry paksaan."
                              : "Price did not confirm the plan. Stayed disciplined with no forced trades."
                            : isId
                              ? "Review diselesaikan tanpa catatan tambahan."
                              : "Review completed without additional notes.")}
                      </p>
                    </div>
                  ) : null}

                  {plan.revisions.length > 0 ? (
                    <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedChangelog((prev) => ({
                            ...prev,
                            [plan.id]: !prev[plan.id]
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-phi)] hover:underline"
                      >
                        <History className="h-3.5 w-3.5" />
                        {isId
                          ? `Changelog Revisi (${plan.revisions.length} perubahan · v1 → v${plan.version})`
                          : `Revision Changelog (${plan.revisions.length} updates · v1 → v${plan.version})`}
                        {showChangelog ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showChangelog ? (
                        <div className="mt-3 space-y-2.5 border-l-2 border-[var(--accent-phi)]/40 pl-4">
                          {plan.revisions.map((rev) => (
                            <div
                              key={rev.id}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Badge tone="phi" className="font-mono-num">
                                    v{rev.version - 1} → v{rev.version}
                                  </Badge>
                                  {rev.previousBias !== rev.nextBias ? (
                                    <span className="font-mono-num text-[11px] font-medium text-[var(--ink-primary)]">
                                      Bias: {rev.previousBias.toUpperCase()} →{" "}
                                      {rev.nextBias.toUpperCase()}
                                    </span>
                                  ) : null}
                                </div>
                                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                                  {new Date(rev.createdAt).toLocaleString(
                                    isId ? "id-ID" : "en-US",
                                    { dateStyle: "short", timeStyle: "short" }
                                  )}
                                </span>
                              </div>
                              <p className="mt-1.5 font-medium text-[var(--ink-primary)]">
                                {isId ? "Alasan:" : "Reason:"} {rev.reason}
                              </p>
                              {rev.previousKeyLevels !== rev.nextKeyLevels ? (
                                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                                  Key Levels: {rev.previousKeyLevels || "-"} →{" "}
                                  {rev.nextKeyLevels || "-"}
                                </p>
                              ) : null}
                              {rev.previousTrigger !== rev.nextTrigger ? (
                                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                  Trigger: {rev.previousTrigger || "-"} → {rev.nextTrigger || "-"}
                                </p>
                              ) : null}
                              {(() => {
                                const snapCharts = extractSnapshotCharts(rev.snapshot)
                                if (snapCharts.length === 0) return null
                                return (
                                  <div className="mt-2.5 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                                    <p className="font-mono-num text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                                      {isId
                                        ? `Arsip Chart v${rev.version - 1}`
                                        : `v${rev.version - 1} Chart Archive`}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                      {snapCharts.map((c, cIdx) => (
                                        <button
                                          key={`snap-${rev.id}-${cIdx}`}
                                          type="button"
                                          onClick={() =>
                                            setLightboxState({
                                              symbol: plan.symbol,
                                              beforeCharts: [],
                                              afterCharts: [],
                                              initialMode: "single",
                                              singleOverrideUrl: c.imageUrl,
                                              singleOverrideLabel: `CHART v${rev.version - 1}${snapCharts.length > 1 ? ` #${cIdx + 1}` : ""}`
                                            })
                                          }
                                          className="group relative cursor-pointer overflow-hidden rounded-sm border border-[var(--border-subtle)]"
                                        >
                                          <img
                                            src={c.thumbUrl || c.imageUrl}
                                            alt={`${plan.symbol} v${rev.version - 1} chart`}
                                            loading="lazy"
                                            decoding="async"
                                            className="h-14 w-24 object-cover transition-transform duration-150 group-hover:scale-105"
                                          />
                                          <span className="font-mono-num absolute top-1 left-1 rounded-sm bg-[var(--ink-primary)]/80 px-1 py-[1px] text-[9px] text-[var(--bg-canvas)]">
                                            v{rev.version - 1}
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )
                              })()}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </MagicCard>
              </BlurFade>
            )
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          isId
            ? `Buat ${periodType === "daily" ? "Daily" : periodType === "weekly" ? "Weekly" : "Monthly"} Plan`
            : `Create ${periodType} Plan`
        }
        maxWidth="sm:max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate()
          }}
        >
          {createError ? (
            <div className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] p-3 text-xs text-[var(--semantic-loss)]">
              {createError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={isId ? "Kelas Aset" : "Asset Class"} required>
              <Select
                value={newAssetClass}
                onChange={(val) => {
                  const ac = val as AssetClass
                  setNewAssetClass(ac)
                  setNewSymbol(SYMBOL_PRESETS[ac][0] ?? "")
                }}
                options={[
                  { value: "indices", label: "Indices Futures" },
                  { value: "commodities", label: "Commodities Futures" },
                  { value: "forex", label: "Forex Futures" },
                  { value: "crypto", label: "Crypto Futures" }
                ]}
              />
            </Field>
            <Field label={isId ? "Simbol / Pair" : "Symbol"} required>
              <Input
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
                placeholder="NQ1!"
                required
              />
            </Field>
            <Field label="Bias" required>
              <Select
                value={newBias}
                onChange={(val) => setNewBias(val as PlanBias)}
                options={[
                  { value: "bullish", label: "Bullish (Long)" },
                  { value: "bearish", label: "Bearish (Short)" },
                  { value: "neutral", label: "Neutral / Range" }
                ]}
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SYMBOL_PRESETS[newAssetClass].map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setNewSymbol(sym)}
                className={`font-mono-num rounded-md border px-2 py-1 text-[11px] transition-colors ${
                  newSymbol === sym
                    ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                {sym}
              </button>
            ))}
          </div>

          {matchingParentOptions.length > 0 ? (
            <Field
              label={
                periodType === "daily"
                  ? isId
                    ? "Tautkan ke Weekly Plan (Opsional)"
                    : "Link to Weekly Plan (Optional)"
                  : isId
                    ? "Tautkan ke Monthly Plan (Opsional)"
                    : "Link to Monthly Plan (Optional)"
              }
            >
              <Select
                value={newParentId}
                onChange={setNewParentId}
                options={[
                  { value: "", label: isId ? "Tautkan otomatis sesuai simbol" : "Auto-link by symbol" },
                  ...matchingParentOptions
                ]}
              />
            </Field>
          ) : null}

          <Field label={isId ? "Narasi & Skenario Utama" : "Primary Narrative"} required>
            <Textarea
              value={newNarrative}
              onChange={(e) => setNewNarrative(e.target.value)}
              placeholder={
                isId
                  ? "Jelaskan struktur HTF/MTF, draw on liquidity, dan ekspektasi pergerakan harga sesi ini..."
                  : "Describe HTF/MTF structure, draw on liquidity, and session expectations..."
              }
              required
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Key Levels / POI">
              <Input
                value={newKeyLevels}
                onChange={(e) => setNewKeyLevels(e.target.value)}
                placeholder="PDL 21,140 / H4 FVG"
              />
            </Field>
            <Field label="Invalidation">
              <Input
                value={newInvalidation}
                onChange={(e) => setNewInvalidation(e.target.value)}
                placeholder="Close H1 < 21,080"
              />
            </Field>
            <Field label="Execution Trigger">
              <Input
                value={newTrigger}
                onChange={(e) => setNewTrigger(e.target.value)}
                placeholder="Sweep London Low + M5 CISD"
              />
            </Field>
          </div>

          <Field
            label={isId ? "Chart Pre-Plan (Opsional)" : "Pre-Plan Charts (Optional)"}
            hint={
              isId
                ? "Tekan Ctrl+V di form ini untuk menempel tangkapan layar chart."
                : "Press Ctrl+V anywhere in this form to paste chart screenshots."
            }
          >
            <PlanChartUploader
              charts={newCharts}
              onRemove={(idx) => setNewCharts((prev) => prev.filter((_, i) => i !== idx))}
              onAnnotate={(idx) => {
                const target = newCharts[idx]
                if (target) setAnnotatingChart({ slot: "create", index: idx, imageUrl: target.imageUrl })
              }}
              onFiles={(files) => void uploadChartFiles(files, setNewCharts, newCharts.length)}
              uploading={uploadingCharts}
              isId={isId}
              fileRef={createFileRef}
              buttonLabel={isId ? "Unggah Chart" : "Upload Chart"}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={createMutation.isPending || uploadingCharts}>
              {createMutation.isPending
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Publikasikan Plan"
                  : "Publish Plan"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reviseTarget)}
        onClose={() => setReviseTarget(null)}
        title={
          reviseTarget
            ? `${isId ? "Revisi Plan" : "Revise Plan"} · ${reviseTarget.symbol} (v${reviseTarget.version} → v${reviseTarget.version + 1})`
            : ""
        }
        maxWidth="sm:max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            reviseMutation.mutate()
          }}
        >
          {reviseError ? (
            <div className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] p-3 text-xs text-[var(--semantic-loss)]">
              {reviseError}
            </div>
          ) : null}

          <Field
            label={isId ? "Alasan Revisi (Wajib untuk Changelog)" : "Revision Reason (Required)"}
            required
            hint={
              isId
                ? "Dokumentasikan perubahan struktur/reaksi harga yang memicu revisi ini."
                : "Document the market shift or invalidation that triggered this revision."
            }
          >
            <Input
              value={reviseReason}
              onChange={(e) => setReviseReason(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: NY Open menembus invalidation H1, struktur berbalik bearish..."
                  : "Example: NY Open broke H1 invalidation, shifting bias bearish..."
              }
              required
            />
          </Field>

          <Field label={isId ? "Bias Terbaru" : "Updated Bias"} required>
            <Select
              value={reviseBias}
              onChange={(val) => setReviseBias(val as PlanBias)}
              options={[
                { value: "bullish", label: "Bullish (Long)" },
                { value: "bearish", label: "Bearish (Short)" },
                { value: "neutral", label: "Neutral / Range" }
              ]}
            />
          </Field>

          <Field label={isId ? "Narasi Terbaru" : "Updated Narrative"} required>
            <Textarea
              value={reviseNarrative}
              onChange={(e) => setReviseNarrative(e.target.value)}
              required
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Key Levels / POI">
              <Input
                value={reviseKeyLevels}
                onChange={(e) => setReviseKeyLevels(e.target.value)}
              />
            </Field>
            <Field label="Invalidation">
              <Input
                value={reviseInvalidation}
                onChange={(e) => setReviseInvalidation(e.target.value)}
              />
            </Field>
            <Field label="Execution Trigger">
              <Input
                value={reviseTrigger}
                onChange={(e) => setReviseTrigger(e.target.value)}
              />
            </Field>
          </div>

          <Field label={isId ? "Update Chart (Opsional)" : "Update Charts (Optional)"}>
            <PlanChartUploader
              charts={reviseCharts}
              onRemove={(idx) => setReviseCharts((prev) => prev.filter((_, i) => i !== idx))}
              onAnnotate={(idx) => {
                const target = reviseCharts[idx]
                if (target) setAnnotatingChart({ slot: "revise", index: idx, imageUrl: target.imageUrl })
              }}
              onFiles={(files) =>
                void uploadChartFiles(files, setReviseCharts, reviseCharts.length)
              }
              uploading={uploadingCharts}
              isId={isId}
              fileRef={reviseFileRef}
              buttonLabel={isId ? "Tambah Chart" : "Add Chart"}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReviseTarget(null)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={reviseMutation.isPending || uploadingCharts}>
              {reviseMutation.isPending
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Simpan Revisi & Catat Changelog"
                  : "Save Revision"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget
            ? `After-Period Review · ${reviewTarget.symbol}`
            : ""
        }
        maxWidth="sm:max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            reviewMutation.mutate()
          }}
        >
          {reviewError ? (
            <div className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] p-3 text-xs text-[var(--semantic-loss)]">
              {reviewError}
            </div>
          ) : null}

          {reviewTarget ? (
            <div className="space-y-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-semibold tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                  BEFORE · PRE-PLAN REFERENCE
                </span>
                <BiasBadge bias={reviewTarget.bias} />
              </div>
              <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {reviewTarget.narrative}
              </p>
              {reviewTarget.charts.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {reviewTarget.charts.map((c, idx) => (
                    <button
                      key={`ref-before-${idx}`}
                      type="button"
                      onClick={() =>
                        setLightboxState({
                          symbol: reviewTarget.symbol,
                          beforeCharts: reviewTarget.charts,
                          afterCharts: reviewCharts,
                          initialMode: reviewCharts.length > 0 ? "side" : "single",
                          initialSide: "before",
                          initialIndex: idx
                        })
                      }
                      className="group relative cursor-pointer overflow-hidden rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    >
                      <img
                        src={c.thumbUrl || c.imageUrl}
                        alt={`${reviewTarget.symbol} before reference`}
                        loading="lazy"
                        decoding="async"
                        className="h-20 w-32 object-cover transition-transform duration-150 group-hover:scale-105"
                      />
                      <span className="font-mono-num absolute top-1 left-1 rounded-sm bg-[var(--ink-primary)]/85 px-1.5 py-[1px] text-[9px] text-[var(--bg-canvas)]">
                        BEFORE{reviewTarget.charts.length > 1 ? ` ${idx + 1}` : ""}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  onClick={() => setReviewPasteSlot("before")}
                  className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--ink-primary)]">
                      {isId
                        ? "Lengkapi Chart Before (opsional, belum ada saat buat plan)"
                        : "Attach Missing Before Chart (optional)"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReviewPasteSlot("before")}
                      className={`font-mono-num cursor-pointer rounded-sm border px-2 py-0.5 text-[10px] ${
                        reviewPasteSlot === "before"
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                          : "border-[var(--border-subtle)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {reviewPasteSlot === "before"
                        ? "Ctrl+V → BEFORE"
                        : isId
                          ? "Arahkan Ctrl+V ke Before"
                          : "Target Ctrl+V here"}
                    </button>
                  </div>
                  <PlanChartUploader
                    charts={reviewBeforeCharts}
                    onRemove={(idx) =>
                      setReviewBeforeCharts((prev) => prev.filter((_, i) => i !== idx))
                    }
                    onAnnotate={(idx) => {
                      const target = reviewBeforeCharts[idx]
                      if (target) {
                        setAnnotatingChart({
                          slot: "reviewBefore",
                          index: idx,
                          imageUrl: target.imageUrl
                        })
                      }
                    }}
                    onFiles={(files) =>
                      void uploadChartFiles(
                        files,
                        setReviewBeforeCharts,
                        reviewBeforeCharts.length
                      )
                    }
                    uploading={uploadingCharts}
                    isId={isId}
                    fileRef={reviewBeforeFileRef}
                    buttonLabel={isId ? "Unggah Chart Before" : "Upload Before Chart"}
                  />
                </div>
              )}
            </div>
          ) : null}

          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  value: "valid",
                  title: isId ? "Valid · Sesuai" : "Valid · Correct",
                  sub: "+30 ΦP",
                  tone: "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                },
                {
                  value: "no_trade",
                  title: isId ? "No Trade · Disiplin" : "No Trade · Disciplined",
                  sub: "+25 ΦP · Streak Safe",
                  tone: "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                },
                {
                  value: "invalidated",
                  title: isId ? "Invalidated · Salah" : "Invalidated",
                  sub: "+15 ΦP · Jujur",
                  tone: "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                }
              ] as const
            ).map((opt) => {
              const active = reviewOutcome === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setReviewOutcome(opt.value)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? opt.tone
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <p className="text-xs font-semibold">{opt.title}</p>
                  <p className="font-mono-num mt-1 text-[10px] opacity-85">{opt.sub}</p>
                </button>
              )
            })}
          </div>

          <Field
            label={isId ? "Evaluasi Akhir Periode" : "After-Period Evaluation"}
            hint={
              isId
                ? "Apa yang berjalan sesuai plan, apa yang salah, atau mengapa kamu memilih No Trade?"
                : "What played out as planned, what invalidated, or why did you stay out?"
            }
          >
            <Textarea
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: Harga menyapu London Low sesuai plan lalu ekspansi ke PDH. Atau: Harga choppy tanpa CISD, disiplin No Trade."
                  : "Example: Price swept London Low and expanded to PDH as mapped. Or: Choppy PA with no CISD, disciplined No Trade."
              }
            />
          </Field>

          <div onClick={() => setReviewPasteSlot("after")}>
            <Field label={isId ? "Chart After-Market (AFTER)" : "After-Market Chart (AFTER)"}>
              <PlanChartUploader
                charts={reviewCharts}
                onRemove={(idx) => setReviewCharts((prev) => prev.filter((_, i) => i !== idx))}
                onAnnotate={(idx) => {
                  const target = reviewCharts[idx]
                  if (target) {
                    setAnnotatingChart({
                      slot: "reviewAfter",
                      index: idx,
                      imageUrl: target.imageUrl
                    })
                  }
                }}
                onFiles={(files) =>
                  void uploadChartFiles(files, setReviewCharts, reviewCharts.length)
                }
                uploading={uploadingCharts}
                isId={isId}
                fileRef={reviewFileRef}
                buttonLabel={isId ? "Unggah Chart Hasil Akhir" : "Upload After Chart"}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReviewTarget(null)}>
              {isId ? "Batal" : "Cancel"}
            </Button>
            <Button type="submit" disabled={reviewMutation.isPending || uploadingCharts}>
              {reviewMutation.isPending
                ? isId
                  ? "Menyimpan..."
                  : "Saving..."
                : isId
                  ? "Simpan Review"
                  : "Save Review"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus Trading Plan?" : "Delete Trading Plan?"}
        description={
          isId
            ? `Plan ${deleteTarget?.symbol} beserta seluruh changelog revisinya akan dihapus permanen.`
            : `Plan ${deleteTarget?.symbol} and its entire revision changelog will be permanently deleted.`
        }
        confirmLabel={isId ? "Hapus Plan" : "Delete Plan"}
        cancelLabel={isId ? "Batal" : "Cancel"}
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <PlanChartLightbox
        state={lightboxState}
        isId={isId}
        onClose={() => setLightboxState(null)}
      />

      <ChartAnnotatorModal
        open={Boolean(annotatingChart)}
        imageUrl={annotatingChart?.imageUrl ?? null}
        locale={locale}
        saving={savingAnnotation}
        onClose={() => setAnnotatingChart(null)}
        onSaveBlob={handleSaveAnnotation}
      />
    </div>
  )
}
