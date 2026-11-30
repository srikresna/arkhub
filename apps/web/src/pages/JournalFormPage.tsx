import {
  useEffect,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent
} from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle,
  ClipboardText,
  Compass,
  Images,
  Trash,
  TrendDown,
  TrendUp,
  UploadSimple,
  Warning
} from "@phosphor-icons/react"
import {
  type AssetClass,
  type ChartPhase,
  type ChartTimeframe,
  type PlanAdherence,
  type TradeChartInput,
  type TradeDirection
} from "@phark/shared"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicPageHeader, ShimmerButton } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  SkeletonRows,
  Textarea,
  type SelectOption
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"

const SYMBOL_PRESETS: Record<AssetClass, readonly string[]> = {
  forex: ["6E1!", "6B1!", "EURUSD", "GBPUSD"],
  commodities: ["GC1!", "XAUUSD", "CL1!", "SI1!"],
  indices: ["NQ1!", "ES1!", "YM1!", "NAS100"],
  crypto: ["BTCUSDT.P", "ETHUSDT.P", "SOLUSDT.P"]
}

const TIER_CONFIG: {
  tier: ChartPhase
  code: string
  defaultTf: ChartTimeframe
  tfOptions: SelectOption[]
}[] = [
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

function normalizeAssetClass(raw: string): AssetClass {
  if (raw === "forex" || raw === "commodities" || raw === "indices" || raw === "crypto") {
    return raw
  }
  return "forex"
}

function normalizeChartTier(raw: string): ChartPhase {
  if (raw === "htf" || raw === "mtf" || raw === "ltf") return raw
  if (raw === "pre_entry") return "htf"
  if (raw === "post_trade") return "ltf"
  return "mtf"
}

export function JournalFormPage() {
  const { id } = useParams<{ id?: string }>()
  const [searchParams] = useSearchParams()
  const isEdit = Boolean(id)
  const { t, locale } = useApp()
  const { notify } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const existingQuery = useQuery({
    queryKey: ["journal", "detail", id],
    queryFn: () => api.journal.get(id!),
    enabled: isEdit
  })

  const [hydrated, setHydrated] = useState(!isEdit)
  const [assetClass, setAssetClass] = useState<AssetClass>("indices")
  const [symbol, setSymbol] = useState(() => (isEdit ? "" : searchParams.get("symbol") ?? ""))
  const [direction, setDirection] = useState<TradeDirection>("long")
  const [rMultiple, setRMultiple] = useState("")
  const [netPnl, setNetPnl] = useState("")

  const [dailyPlanId, setDailyPlanId] = useState(() => (isEdit ? "" : searchParams.get("planId") ?? ""))
  const [planAdherence, setPlanAdherence] = useState<PlanAdherence>(() =>
    !isEdit && searchParams.get("planId") ? "aligned" : "no_plan"
  )
  const [planAdherenceNote, setPlanAdherenceNote] = useState("")
  const [planAutoLinkDismissed, setPlanAutoLinkDismissed] = useState(false)

  const [bias, setBias] = useState("")
  const [narrative, setNarrative] = useState("")
  const [confluence, setConfluence] = useState("")
  const [executionPsychology, setExecutionPsychology] = useState("")
  const [postExecutionNotes, setPostExecutionNotes] = useState("")

  const activeDailyQuery = useQuery({
    queryKey: ["plans", "active-daily", symbol.trim().toUpperCase()],
    queryFn: () => api.plans.activeDaily(symbol.trim() || undefined)
  })

  const activePlanMatch = activeDailyQuery.data?.matched ?? null
  const recentDailyPlans = activeDailyQuery.data?.recentDailyPlans ?? []
  const hasDailyPlans = recentDailyPlans.length > 0
  const hasLinkedPlan = dailyPlanId.trim().length > 0
  const selectedPlan = recentDailyPlans.find((p) => p.id === dailyPlanId) ?? null

  useEffect(() => {
    if (isEdit || planAutoLinkDismissed) return
    if (
      !dailyPlanId &&
      activePlanMatch &&
      symbol.trim() &&
      activePlanMatch.symbol.toUpperCase() === symbol.trim().toUpperCase()
    ) {
      setDailyPlanId(activePlanMatch.id)
      setPlanAdherence(activePlanMatch.version > 1 ? "revised_plan" : "aligned")
    }
  }, [isEdit, planAutoLinkDismissed, dailyPlanId, activePlanMatch, symbol])

  const [charts, setCharts] = useState<TradeChartInput[]>([])
  const [activePasteTier, setActivePasteTier] = useState<ChartPhase>("htf")
  const [draggingTier, setDraggingTier] = useState<ChartPhase | null>(null)
  const [uploadingTier, setUploadingTier] = useState<ChartPhase | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isEdit || hydrated || !existingQuery.data) return
    const { trade, charts: existingCharts } = existingQuery.data
    setAssetClass(normalizeAssetClass(trade.assetClass))
    setSymbol(trade.symbol)
    setDirection(trade.direction)
    setRMultiple(trade.rMultiple !== null ? String(trade.rMultiple) : "")
    setNetPnl(trade.netPnl !== null ? String(trade.netPnl) : "")

    const meta = trade.metadata ?? {}
    const linkedPlanId = meta.dailyPlanId ?? ""
    setDailyPlanId(linkedPlanId)
    setPlanAdherence(
      linkedPlanId
        ? meta.planAdherence && meta.planAdherence !== "no_plan"
          ? meta.planAdherence
          : "aligned"
        : "no_plan"
    )
    setPlanAdherenceNote(linkedPlanId ? meta.planAdherenceNote ?? "" : "")
    setBias(meta.bias ?? "")
    setNarrative(meta.narrative ?? "")
    setConfluence(meta.confluence ?? "")
    setExecutionPsychology(meta.executionPsychology ?? "")
    setPostExecutionNotes(meta.postExecutionNotes ?? trade.notes ?? "")

    setCharts(
      existingCharts.map((c, idx) => ({
        id: c.id,
        timeframe: c.timeframe,
        customTimeframe: c.customTimeframe ?? undefined,
        phase: normalizeChartTier(c.phase),
        imageUrl: c.imageUrl,
        thumbUrl: c.thumbUrl,
        width: c.width,
        height: c.height,
        sizeBytes: c.sizeBytes,
        caption: c.caption ?? "",
        sortOrder: idx
      }))
    )
    setHydrated(true)
  }, [isEdit, hydrated, existingQuery.data])

  const handleFilesForTier = async (tier: ChartPhase, fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"))
    if (files.length === 0) return
    setUploadingTier(tier)
    setActivePasteTier(tier)
    setError(null)
    try {
      const res = await api.media.uploadCharts(files)
      const tierMeta = TIER_CONFIG.find((cfg) => cfg.tier === tier) ?? TIER_CONFIG[0]
      setCharts((prev) => {
        const appended: TradeChartInput[] = res.charts.map((item, idx) => ({
          timeframe: tierMeta.defaultTf,
          phase: tier,
          imageUrl: item.imageUrl,
          thumbUrl: item.thumbUrl,
          width: item.width,
          height: item.height,
          sizeBytes: item.sizeBytes,
          caption: "",
          sortOrder: prev.length + idx
        }))
        return [...prev, ...appended]
      })
      notify(
        locale === "id"
          ? `${res.charts.length} chart ${tier.toUpperCase()} dioptimasi ke WebP.`
          : `${res.charts.length} ${tier.toUpperCase()} chart(s) optimized to WebP.`,
        "success"
      )
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to optimize chart image."
      setError(msg)
      notify(msg, "error")
    } finally {
      setUploadingTier(null)
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLFormElement>) => {
    const files: File[] = []
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile()
        if (f) files.push(f)
      }
    }
    if (files.length > 0) {
      e.preventDefault()
      handleFilesForTier(activePasteTier, files)
    }
  }

  const handleDragOver = (tier: ChartPhase) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (draggingTier !== tier) setDraggingTier(tier)
  }

  const handleDrop = (tier: ChartPhase) => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDraggingTier(null)
    if (e.dataTransfer.files?.length) {
      handleFilesForTier(tier, e.dataTransfer.files)
    }
  }

  const moveChartWithinTier = (tier: ChartPhase, globalIdx: number, delta: -1 | 1) => {
    setCharts((prev) => {
      const tierIndices = prev
        .map((c, idx) => ({ c, idx }))
        .filter((x) => x.c.phase === tier)
        .map((x) => x.idx)
      const pos = tierIndices.indexOf(globalIdx)
      const targetPos = pos + delta
      if (pos < 0 || targetPos < 0 || targetPos >= tierIndices.length) return prev
      const swapIdx = tierIndices[targetPos]
      const copy = [...prev]
      const temp = copy[globalIdx]
      copy[globalIdx] = copy[swapIdx]
      copy[swapIdx] = temp
      return copy
    })
  }

  const submitTrade = async (submitForReview: boolean) => {
    if (!symbol.trim()) {
      setError(locale === "id" ? "Simbol aset wajib diisi." : "Asset symbol is required.")
      return
    }
    const parsedR = rMultiple.trim() === "" ? null : Number(rMultiple)
    const parsedPnl = netPnl.trim() === "" ? null : Number(netPnl)
    if ((parsedR !== null && Number.isNaN(parsedR)) || (parsedPnl !== null && Number.isNaN(parsedPnl))) {
      setError(
        locale === "id"
          ? "Nilai RR atau Net P&L harus berupa angka yang valid."
          : "RR and Net P&L must be valid numbers."
      )
      return
    }

    setSaving(true)
    setError(null)
    try {
      const orderedCharts: TradeChartInput[] = [
        ...charts.filter((c) => c.phase === "htf"),
        ...charts.filter((c) => c.phase === "mtf"),
        ...charts.filter((c) => c.phase === "ltf")
      ].map((c, idx) => ({ ...c, sortOrder: idx }))

      const resolvedAdherence: PlanAdherence = hasLinkedPlan
        ? planAdherence !== "no_plan"
          ? planAdherence
          : "aligned"
        : "no_plan"

      const payload = {
        assetClass,
        symbol: symbol.trim().toUpperCase(),
        direction,
        rMultiple: parsedR,
        netPnl: parsedPnl,
        setupTags: [],
        metadata: {
          market: "futures" as const,
          dailyPlanId: hasLinkedPlan ? dailyPlanId : undefined,
          planAdherence: resolvedAdherence,
          planAdherenceNote: hasLinkedPlan ? planAdherenceNote.trim() || undefined : undefined,
          bias: bias.trim() || undefined,
          narrative: narrative.trim() || undefined,
          confluence: confluence.trim() || undefined,
          executionPsychology: executionPsychology.trim() || undefined,
          postExecutionNotes: postExecutionNotes.trim() || undefined
        },
        submitForReview,
        charts: orderedCharts
      }

      const saved = isEdit
        ? await api.journal.update(id!, payload)
        : await api.journal.create(payload)

      await queryClient.invalidateQueries({ queryKey: ["journal"] })
      await queryClient.invalidateQueries({ queryKey: ["gamification"] })
      await queryClient.invalidateQueries({ queryKey: ["plans"] })
      notify(
        isEdit
          ? locale === "id"
            ? "Perubahan jurnal tersimpan."
            : "Trade changes saved."
          : submitForReview
            ? locale === "id"
              ? "Jurnal disimpan & masuk antrean review mentor."
              : "Trade saved and submitted for mentor review."
            : locale === "id"
              ? "Jurnal trading tersimpan."
              : "Trade journal saved.",
        "success"
      )
      navigate(`/app/journal/${saved.trade.id}`)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      setError(msg)
      notify(msg, "error")
    } finally {
      setSaving(false)
    }
  }

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    submitTrade(false)
  }

  if (isEdit && existingQuery.isLoading) {
    return <SkeletonRows rows={5} label={t.common.loading} />
  }

  const assetOptions: { value: AssetClass; label: string }[] = [
    { value: "forex", label: t.journal.forexAsset },
    { value: "commodities", label: t.journal.commoditiesAsset },
    { value: "indices", label: t.journal.indicesAsset },
    { value: "crypto", label: t.journal.cryptoAsset }
  ]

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

  const parsedRPreview = rMultiple.trim() !== "" && !Number.isNaN(Number(rMultiple)) ? Number(rMultiple) : null

  return (
    <BlurFade className="mx-auto max-w-4xl space-y-6 pb-10">
      <MagicPageHeader
        eyebrow="FUTURES EXECUTION ENTRY"
        title={
          isEdit
            ? locale === "id"
              ? `Ubah Jurnal ${symbol}`
              : `Edit Trade ${symbol}`
            : t.desk.logNewTrade
        }
        description={
          locale === "id"
            ? "Isi instrumen, hasil RR/P&L, tesis setup, serta lampiran chart HTF, MTF, dan LTF."
            : "Record your instrument, RR/P&L outcome, setup thesis, and HTF, MTF, and LTF charts."
        }
        actions={
          <Link
            to={isEdit ? `/app/journal/${id}` : "/app/journal"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t.common.back}</span>
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] px-4 py-3 text-sm text-[var(--semantic-loss)]"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleFormSubmit} onPaste={handlePaste} className="space-y-6">
        <Card magic>
          <CardHeader
            eyebrow="01 · ASSET & OUTCOME"
            title={locale === "id" ? "Instrumen Futures & Hasil Trade" : "Futures Instrument & Outcome"}
            description={
              locale === "id"
                ? "Pilih kelas aset futures, simbol, arah eksekusi, hasil RR, dan Net P&L."
                : "Select your futures asset class, symbol, execution direction, RR result, and Net P&L."
            }
          />

          <div className="mt-5 space-y-5">
            <Field label={locale === "id" ? "Kelas Aset" : "Asset Class"} meta="Futures">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {assetOptions.map((opt) => {
                  const selected = assetClass === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAssetClass(opt.value)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-all",
                        selected
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      <span className="text-sm font-semibold">{opt.label}</span>
                      <span
                        className={cn(
                          "font-mono-num mt-0.5 text-[10px] tracking-wider uppercase",
                          selected ? "text-[var(--bg-canvas)]/75" : "text-[var(--ink-muted)]"
                        )}
                      >
                        {t.journal.futuresTag}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field
                label={locale === "id" ? "Simbol" : "Symbol"}
                htmlFor="trade-symbol"
                required
              >
                <Input
                  id="trade-symbol"
                  required
                  placeholder={SYMBOL_PRESETS[assetClass][0]}
                  value={symbol}
                  onChange={(e) => {
                    setSymbol(e.target.value)
                    setPlanAutoLinkDismissed(false)
                  }}
                  className="font-mono-num uppercase"
                />
              </Field>

              <Field label={locale === "id" ? "Arah (Direction)" : "Direction"} required>
                <div className="grid grid-cols-2 gap-2">
                  {(["long", "short"] as const).map((side) => {
                    const active = direction === side
                    const Icon = side === "long" ? TrendUp : TrendDown
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setDirection(side)}
                        className={cn(
                          "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold uppercase transition-all",
                          active
                            ? side === "long"
                              ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                              : "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <Icon size={14} aria-hidden="true" />
                        <span>{side}</span>
                      </button>
                    )
                  })}
                </div>
              </Field>

              <Field
                label="R-Multiple (RR)"
                htmlFor="trade-rr"
                meta={
                  parsedRPreview !== null
                    ? `${parsedRPreview > 0 ? "+" : ""}${parsedRPreview.toFixed(2)}R`
                    : undefined
                }
              >
                <Input
                  id="trade-rr"
                  type="number"
                  step="any"
                  placeholder="2.50"
                  suffix="R"
                  value={rMultiple}
                  onChange={(e) => setRMultiple(e.target.value)}
                  className="font-mono-num"
                />
              </Field>

              <Field label="Net P&L" htmlFor="trade-pnl">
                <Input
                  id="trade-pnl"
                  type="number"
                  step="any"
                  placeholder="480.00"
                  prefix="$"
                  value={netPnl}
                  onChange={(e) => setNetPnl(e.target.value)}
                  className="font-mono-num"
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-num mr-1 text-[11px] text-[var(--ink-muted)]">
                {locale === "id" ? "Cepat:" : "Quick:"}
              </span>
              {SYMBOL_PRESETS[assetClass].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setSymbol(preset)
                    setPlanAutoLinkDismissed(false)
                  }}
                  className={cn(
                    "font-mono-num rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                    symbol.toUpperCase() === preset
                      ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card
          magic
          gradientTone={
            hasLinkedPlan && (planAdherence === "aligned" || planAdherence === "revised_plan")
              ? "profit"
              : hasLinkedPlan && planAdherence === "off_plan"
                ? "loss"
                : "phi"
          }
        >
          <CardHeader
            eyebrow="02 · DAILY PLAN CONFIRMATION"
            title={
              locale === "id"
                ? "Konfirmasi Kesesuaian Daily Plan"
                : "Daily Plan Adherence Check"
            }
            description={
              locale === "id"
                ? "Tautkan trade ini ke Daily Plan harianmu untuk mengukur performa On-Plan vs Off-Plan secara jujur."
                : "Link this trade to your Daily Plan to measure honest On-Plan vs Off-Plan performance."
            }
            action={
              <Link to="/app/plans">
                <Button type="button" variant="secondary" size="sm" className="gap-1.5">
                  <Compass size={14} aria-hidden="true" />
                  <span>{locale === "id" ? "Buka Trading Plan" : "Open Plans"}</span>
                </Button>
              </Link>
            }
          />

          <div className="mt-5 space-y-4">
            {activeDailyQuery.isLoading && !hasLinkedPlan ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                {locale === "id" ? "Memuat daftar Daily Plan..." : "Loading your Daily Plans..."}
              </div>
            ) : !hasDailyPlans && !hasLinkedPlan ? (
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClipboardText size={15} className="text-[var(--ink-secondary)]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                      {locale === "id"
                        ? "Belum ada Daily Plan yang tersedia"
                        : "No Daily Plan available yet"}
                    </span>
                    <Badge tone="neutral">
                      {locale === "id" ? "Otomatis: Tanpa Plan" : "Auto: No Plan"}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {locale === "id"
                      ? "Penilaian kesesuaian plan baru aktif setelah kamu membuat dan menautkan Daily Plan. Trade ini otomatis dicatat sebagai Tanpa Plan."
                      : "Plan adherence checks only unlock after you create and link a Daily Plan. This trade will automatically be logged as No Plan."}
                  </p>
                </div>
                <Link to="/app/plans" className="shrink-0">
                  <Button type="button" variant="secondary" size="sm" className="gap-1.5">
                    <Compass size={14} aria-hidden="true" />
                    <span>{locale === "id" ? "Buat Daily Plan" : "Create Daily Plan"}</span>
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                <Field
                  label={locale === "id" ? "Tautkan Daily Plan" : "Linked Daily Plan"}
                  meta={
                    activePlanMatch && activePlanMatch.id === dailyPlanId
                      ? locale === "id"
                        ? "Terdeteksi otomatis"
                        : "Auto-detected"
                      : undefined
                  }
                >
                  <Select
                    value={dailyPlanId}
                    onChange={(val) => {
                      setDailyPlanId(val)
                      if (val) {
                        setPlanAutoLinkDismissed(false)
                        const found = recentDailyPlans.find((p) => p.id === val)
                        if (planAdherence === "no_plan") {
                          setPlanAdherence(found && found.version > 1 ? "revised_plan" : "aligned")
                        }
                      } else {
                        setPlanAutoLinkDismissed(true)
                        setPlanAdherence("no_plan")
                      }
                    }}
                    options={[
                      {
                        value: "",
                        label:
                          locale === "id"
                            ? "Tidak ditautkan / Tanpa Daily Plan"
                            : "Unlinked / No Daily Plan"
                      },
                      ...(hasLinkedPlan && !selectedPlan
                        ? [
                            {
                              value: dailyPlanId,
                              label:
                                locale === "id"
                                  ? "Daily Plan tertaut (arsip)"
                                  : "Linked Daily Plan (archived)"
                            }
                          ]
                        : []),
                      ...recentDailyPlans.map((p) => ({
                        value: p.id,
                        label: `${p.periodKey} · ${p.symbol} · ${p.bias.toUpperCase()} (v${p.version})`
                      }))
                    ]}
                  />
                </Field>

                {selectedPlan ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="phi" className="font-mono-num">
                        {selectedPlan.symbol} · v{selectedPlan.version}
                      </Badge>
                      <Badge
                        tone={
                          selectedPlan.bias === "bullish"
                            ? "profit"
                            : selectedPlan.bias === "bearish"
                              ? "loss"
                              : "neutral"
                        }
                      >
                        {selectedPlan.bias.toUpperCase()}
                      </Badge>
                      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {selectedPlan.periodKey}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 leading-relaxed text-[var(--ink-primary)]">
                      {selectedPlan.narrative}
                    </p>
                    {selectedPlan.executionTrigger ? (
                      <p className="mt-1.5 text-[11px] text-[var(--accent-phi)]">
                        Trigger: {selectedPlan.executionTrigger}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {hasLinkedPlan ? (
                  <>
                    <Field
                      label={
                        locale === "id"
                          ? "Apakah eksekusi ini sesuai Daily Plan?"
                          : "Did this trade follow your Daily Plan?"
                      }
                    >
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {(
                          [
                            {
                              value: "aligned",
                              label: locale === "id" ? "Sesuai Plan Awal" : "Aligned With Plan",
                              sub: "+15 ΦP",
                              icon: CheckCircle,
                              activeClass:
                                "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                            },
                            {
                              value: "revised_plan",
                              label: locale === "id" ? "Sesuai Revisi Plan" : "Followed Revision",
                              sub: "+10 ΦP",
                              icon: Compass,
                              activeClass:
                                "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                            },
                            {
                              value: "off_plan",
                              label:
                                locale === "id"
                                  ? "Di Luar Plan (Impulsif)"
                                  : "Off-Plan / Impulsive",
                              sub: locale === "id" ? "Audit disiplin" : "Discipline audit",
                              icon: Warning,
                              activeClass:
                                "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                            }
                          ] as const
                        ).map((opt) => {
                          const active = planAdherence === opt.value
                          const Icon = opt.icon
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setPlanAdherence(opt.value)}
                              className={cn(
                                "flex flex-col items-start rounded-xl border p-3 text-left transition-all",
                                active
                                  ? opt.activeClass
                                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                <Icon size={14} aria-hidden="true" />
                                <span className="text-xs font-semibold">{opt.label}</span>
                              </div>
                              <span className="font-mono-num mt-1 text-[10px] opacity-80">
                                {opt.sub}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </Field>

                    <Field
                      label={
                        locale === "id"
                          ? "Catatan Kesesuaian Plan (Opsional)"
                          : "Plan Adherence Note (Optional)"
                      }
                      htmlFor="plan-adherence-note"
                    >
                      <Input
                        id="plan-adherence-note"
                        value={planAdherenceNote}
                        onChange={(e) => setPlanAdherenceNote(e.target.value)}
                        placeholder={
                          locale === "id"
                            ? "Contoh: Entry tepat setelah sweep London Low & M5 CISD sesuai plan v1..."
                            : "Example: Entered right after London Low sweep & M5 CISD per plan v1..."
                        }
                      />
                    </Field>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
                    <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                      <ClipboardText size={14} className="shrink-0" aria-hidden="true" />
                      <span>
                        {locale === "id"
                          ? "Pilih Daily Plan di atas untuk menilai kesesuaian eksekusi. Tanpa tautan, trade dicatat sebagai Tanpa Plan."
                          : "Select a Daily Plan above to evaluate execution adherence. Without a linked plan, this trade is recorded as No Plan."}
                      </span>
                    </div>
                    <Badge tone="neutral">{locale === "id" ? "Tanpa Plan" : "No Plan"}</Badge>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        <Card magic>
          <CardHeader
            eyebrow="03 · SETUP THESIS"
            title={locale === "id" ? "Struktur Setup & Psikologi Eksekusi" : "Setup Breakdown & Execution Psychology"}
            description={
              locale === "id"
                ? "Tulis logika trade secara runtut agar mudah dievaluasi sendiri maupun bersama mentor."
                : "Document your thesis cleanly across all five stages for honest review."
            }
          />

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label={t.journal.biasLabel} htmlFor="setup-bias" meta="01">
              <Textarea
                id="setup-bias"
                placeholder={t.journal.biasPlaceholder}
                value={bias}
                onChange={(e) => setBias(e.target.value)}
              />
            </Field>

            <Field label={t.journal.narrativeLabel} htmlFor="setup-narrative" meta="02">
              <Textarea
                id="setup-narrative"
                placeholder={t.journal.narrativePlaceholder}
                value={narrative}
                onChange={(e) => setNarrative(e.target.value)}
              />
            </Field>

            <Field label={t.journal.confluenceLabel} htmlFor="setup-confluence" meta="03">
              <Textarea
                id="setup-confluence"
                placeholder={t.journal.confluencePlaceholder}
                value={confluence}
                onChange={(e) => setConfluence(e.target.value)}
              />
            </Field>

            <Field
              label={t.journal.executionPsychologyLabel}
              htmlFor="setup-psychology"
              meta="04"
            >
              <Textarea
                id="setup-psychology"
                placeholder={t.journal.executionPsychologyPlaceholder}
                value={executionPsychology}
                onChange={(e) => setExecutionPsychology(e.target.value)}
              />
            </Field>

            <div className="md:col-span-2">
              <Field
                label={t.journal.postExecutionNotesLabel}
                htmlFor="setup-post-notes"
                meta="05"
              >
                <Textarea
                  id="setup-post-notes"
                  placeholder={t.journal.postExecutionNotesPlaceholder}
                  value={postExecutionNotes}
                  onChange={(e) => setPostExecutionNotes(e.target.value)}
                  className="min-h-[112px]"
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card magic>
          <CardHeader
            eyebrow="03 · CHART ATTACHMENTS"
            title={t.journal.chartsTitle}
            description={t.journal.uploadHint}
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
            {TIER_CONFIG.map((cfg) => {
              const tierCharts = charts
                .map((chart, globalIdx) => ({ chart, globalIdx }))
                .filter((item) => item.chart.phase === cfg.tier)
              const isPasteTarget = activePasteTier === cfg.tier
              const isDragging = draggingTier === cfg.tier
              const isUploading = uploadingTier === cfg.tier

              return (
                <div
                  key={cfg.tier}
                  onClick={() => setActivePasteTier(cfg.tier)}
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
                      <span>
                        {isUploading
                          ? "Optimizing..."
                          : locale === "id"
                            ? `Upload ${cfg.code}`
                            : `Upload ${cfg.code}`}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          if (e.target.files) {
                            handleFilesForTier(cfg.tier, e.target.files)
                            e.target.value = ""
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div
                    onDragOver={handleDragOver(cfg.tier)}
                    onDragLeave={() => setDraggingTier(null)}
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
                        ? `Seret gambar ke sini atau klik area ini lalu tekan Ctrl+V untuk lampirkan ke ${cfg.code} (jumlah bebas)`
                        : `Drop screenshots here or click this box and press Ctrl+V to attach to ${cfg.code} (unlimited)`}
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
                          <div className="grid gap-2.5 sm:col-span-7 sm:grid-cols-2">
                            <Select
                              size="sm"
                              ariaLabel={`Timeframe for ${cfg.code} chart ${localIdx + 1}`}
                              value={chart.timeframe}
                              onChange={(val) =>
                                setCharts((prev) =>
                                  prev.map((item, i) =>
                                    i === globalIdx
                                      ? { ...item, timeframe: val as ChartTimeframe }
                                      : item
                                  )
                                )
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
                              onChange={(e) =>
                                setCharts((prev) =>
                                  prev.map((item, i) =>
                                    i === globalIdx ? { ...item, caption: e.target.value } : item
                                  )
                                )
                              }
                              className="h-9 text-xs"
                            />
                            {chart.timeframe === "custom" ? (
                              <Input
                                aria-label={`Custom timeframe for ${cfg.code} chart ${localIdx + 1}`}
                                placeholder="Custom TF (e.g. 2H, 3M, 15S)"
                                value={chart.customTimeframe ?? ""}
                                onChange={(e) =>
                                  setCharts((prev) =>
                                    prev.map((item, i) =>
                                      i === globalIdx
                                        ? { ...item, customTimeframe: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="h-9 font-mono-num text-xs sm:col-span-2"
                              />
                            ) : null}
                            <p className="font-mono-num text-[11px] text-[var(--ink-muted)] sm:col-span-2">
                              WebP · {chart.width}x{chart.height} · {Math.round(chart.sizeBytes / 1024)} KB
                            </p>
                          </div>
                          <div className="flex items-center justify-end gap-1 sm:col-span-2">
                            <button
                              type="button"
                              disabled={localIdx === 0}
                              onClick={() => moveChartWithinTier(cfg.tier, globalIdx, -1)}
                              aria-label="Move chart up"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                            >
                              <ArrowUp size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={localIdx === tierCharts.length - 1}
                              onClick={() => moveChartWithinTier(cfg.tier, globalIdx, 1)}
                              aria-label="Move chart down"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                            >
                              <ArrowDown size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCharts((prev) => prev.filter((_, i) => i !== globalIdx))
                              }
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
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="submit" variant="secondary" size="lg" disabled={saving || uploadingTier !== null}>
            {t.journal.savePrivate}
          </Button>
          {!isEdit ? (
            <ShimmerButton
              type="button"
              size="lg"
              disabled={saving || uploadingTier !== null}
              onClick={() => submitTrade(true)}
            >
              {t.journal.saveAndSubmit}
            </ShimmerButton>
          ) : null}
        </div>
      </form>
    </BlurFade>
  )
}
