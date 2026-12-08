import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, TrendDown, TrendUp } from "@phosphor-icons/react"
import {
  resolveDefaultTradeMarket,
  type AssetClass,
  type ChartPhase,
  type PlanAdherence,
  type TradeChartInput,
  type TradeDirection
} from "@phark/shared"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicPageHeader, ShimmerButton } from "../components/magic/MagicPrimitives"
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  Input,
  SkeletonRows
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"
import {
  EMPTY_JOURNAL_EXECUTION_DRAFT,
  JournalExecutionFields,
  parseExecutionNumber,
  type JournalExecutionDraft
} from "../components/journal/JournalExecutionFields"
import { JournalDailyPlanSection } from "../components/journal/JournalDailyPlanSection"
import { JournalPlaybookSection } from "../components/journal/JournalPlaybookSection"
import { JournalThesisSection } from "../components/journal/JournalThesisSection"
import {
  JOURNAL_TIER_CONFIG,
  JournalChartsSection
} from "../components/journal/JournalChartsSection"

const SYMBOL_PRESETS: Record<AssetClass, readonly string[]> = {
  forex: ["6E1!", "6B1!", "EURUSD", "GBPUSD"],
  commodities: ["GC1!", "XAUUSD", "CL1!", "SI1!"],
  indices: ["NQ1!", "ES1!", "YM1!", "NAS100"],
  crypto: ["BTCUSDT.P", "ETHUSDT.P", "SOLUSDT.P"]
}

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

function numToStr(v: number | null | undefined): string {
  return typeof v === "number" && Number.isFinite(v) ? String(v) : ""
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

  const hydratedIdRef = useRef<string | null>(isEdit ? null : "__new__")
  const [assetClass, setAssetClass] = useState<AssetClass>("indices")
  const [symbol, setSymbol] = useState(() => (isEdit ? "" : searchParams.get("symbol") ?? ""))
  const [direction, setDirection] = useState<TradeDirection>("long")
  const [rMultiple, setRMultiple] = useState("")
  const [netPnl, setNetPnl] = useState("")
  const [execution, setExecution] = useState<JournalExecutionDraft>(EMPTY_JOURNAL_EXECUTION_DRAFT)

  const [dailyPlanId, setDailyPlanId] = useState(() => (isEdit ? "" : searchParams.get("planId") ?? ""))
  const [planAdherence, setPlanAdherence] = useState<PlanAdherence>(() =>
    !isEdit && searchParams.get("planId") ? "aligned" : "no_plan"
  )
  const [planAdherenceNote, setPlanAdherenceNote] = useState("")
  const [planAutoLinkDismissed, setPlanAutoLinkDismissed] = useState(false)
  const [playbookId, setPlaybookId] = useState(() =>
    isEdit ? "" : searchParams.get("playbookId") ?? ""
  )
  const [playbookChecklistChecked, setPlaybookChecklistChecked] = useState<string[]>([])
  const [tradingRulesChecked, setTradingRulesChecked] = useState<string[]>([])

  const [bias, setBias] = useState("")
  const [narrative, setNarrative] = useState("")
  const [confluence, setConfluence] = useState("")
  const [executionPsychology, setExecutionPsychology] = useState("")
  const [postExecutionNotes, setPostExecutionNotes] = useState("")

  const activeDailyQuery = useQuery({
    queryKey: ["plans", "active-daily", symbol.trim().toUpperCase()],
    queryFn: () => api.plans.activeDaily(symbol.trim() || undefined)
  })

  const playbooksQuery = useQuery({
    queryKey: ["playbooks"],
    queryFn: () => api.playbooks.list(),
    staleTime: 60_000
  })

  const myProfileQuery = useQuery({
    queryKey: ["gamification", "profile", "me"],
    queryFn: () => api.gamification.profile("me"),
    staleTime: 60_000
  })

  const activePlanMatch = activeDailyQuery.data?.matched ?? null
  const recentDailyPlans = activeDailyQuery.data?.recentDailyPlans ?? []
  const hasLinkedPlan = dailyPlanId.trim().length > 0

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
    const targetKey = id ?? "__new__"
    if (hydratedIdRef.current === targetKey) return
    if (!id) {
      hydratedIdRef.current = "__new__"
      setAssetClass("indices")
      setSymbol(searchParams.get("symbol") ?? "")
      setDirection("long")
      setRMultiple("")
      setNetPnl("")
      setExecution(EMPTY_JOURNAL_EXECUTION_DRAFT)
      const nextPlanId = searchParams.get("planId") ?? ""
      setDailyPlanId(nextPlanId)
      setPlanAdherence(nextPlanId ? "aligned" : "no_plan")
      setPlanAdherenceNote("")
      setPlanAutoLinkDismissed(false)
      setPlaybookId(searchParams.get("playbookId") ?? "")
      setPlaybookChecklistChecked([])
      setTradingRulesChecked([])
      setBias("")
      setNarrative("")
      setConfluence("")
      setExecutionPsychology("")
      setPostExecutionNotes("")
      setCharts([])
      setError(null)
      return
    }
    hydratedIdRef.current = null
    setError(null)
  }, [id, searchParams])

  useEffect(() => {
    if (!isEdit || !id || !existingQuery.data) return
    if (existingQuery.data.trade.id !== id) return
    if (hydratedIdRef.current === id) return
    const { trade, charts: existingCharts } = existingQuery.data
    setAssetClass(normalizeAssetClass(trade.assetClass))
    setSymbol(trade.symbol)
    setDirection(trade.direction)
    setRMultiple(trade.rMultiple !== null ? String(trade.rMultiple) : "")
    setNetPnl(trade.netPnl !== null ? String(trade.netPnl) : "")
    setExecution({
      entryPrice: trade.entryPrice > 0 ? String(trade.entryPrice) : "",
      stopLoss: numToStr(trade.stopLoss),
      takeProfit: numToStr(trade.takeProfit),
      exitPrice: numToStr(trade.exitPrice),
      riskAmount: numToStr(trade.riskAmount),
      positionSize: numToStr(trade.positionSize),
      sizeUnit: trade.sizeUnit || "lots",
      contractMultiplier: numToStr(trade.contractMultiplier),
      accountEquityAtEntry: numToStr(trade.accountEquityAtEntry)
    })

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
    setPlaybookId(meta.playbookId ?? "")
    setPlaybookChecklistChecked(meta.playbookChecklistChecked ? [...meta.playbookChecklistChecked] : [])
    setTradingRulesChecked(meta.tradingRulesChecked ? [...meta.tradingRulesChecked] : [])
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
    hydratedIdRef.current = id
  }, [isEdit, id, existingQuery.data])

  const handleFilesForTier = async (tier: ChartPhase, fileList: FileList | File[]) => {
    const rawFiles = Array.from(fileList)
    if (rawFiles.length === 0) return
    const files = rawFiles.filter((f) => f.type.startsWith("image/"))
    if (files.length === 0) {
      notify(
        locale === "id"
          ? "Hanya file gambar (PNG, JPG, WebP) yang didukung untuk chart."
          : "Only image files (PNG, JPG, WebP) are supported for charts.",
        "error"
      )
      return
    }
    setUploadingTier(tier)
    setActivePasteTier(tier)
    setError(null)
    try {
      const res = await api.media.uploadCharts(files)
      const tierMeta = JOURNAL_TIER_CONFIG.find((cfg) => cfg.tier === tier) ?? JOURNAL_TIER_CONFIG[0]!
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

  const moveChartWithinTier = (tier: ChartPhase, globalIdx: number, delta: -1 | 1) => {
    setCharts((prev) => {
      const tierIndices = prev
        .map((c, idx) => ({ c, idx }))
        .filter((x) => x.c.phase === tier)
        .map((x) => x.idx)
      const pos = tierIndices.indexOf(globalIdx)
      const targetPos = pos + delta
      if (pos < 0 || targetPos < 0 || targetPos >= tierIndices.length) return prev
      const swapIdx = tierIndices[targetPos]!
      const copy = [...prev]
      const temp = copy[globalIdx]!
      copy[globalIdx] = copy[swapIdx]!
      copy[swapIdx] = temp
      return copy
    })
  }

  const submitTrade = async (submitForReview: boolean) => {
    if (!symbol.trim()) {
      setError(locale === "id" ? "Simbol aset wajib diisi." : "Asset symbol is required.")
      return
    }
    const parsedR = parseExecutionNumber(rMultiple)
    const parsedPnl = parseExecutionNumber(netPnl)
    const parsedEntry = parseExecutionNumber(execution.entryPrice)
    const parsedSl = parseExecutionNumber(execution.stopLoss)
    const parsedTp = parseExecutionNumber(execution.takeProfit)
    const parsedExit = parseExecutionNumber(execution.exitPrice)
    const parsedRisk = parseExecutionNumber(execution.riskAmount)
    const parsedSize = parseExecutionNumber(execution.positionSize)
    const parsedMult = parseExecutionNumber(execution.contractMultiplier)
    const parsedEquity = parseExecutionNumber(execution.accountEquityAtEntry)

    const numericFields = [parsedR, parsedPnl, parsedEntry, parsedSl, parsedTp, parsedExit, parsedRisk, parsedSize, parsedMult, parsedEquity]
    if (numericFields.some((v) => v !== null && Number.isNaN(v))) {
      setError(locale === "id" ? "Nilai angka eksekusi, RR, atau Net P&L harus valid." : "Execution prices, sizing, RR, and Net P&L must be valid numbers.")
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
        entryPrice: parsedEntry,
        stopLoss: parsedSl,
        takeProfit: parsedTp,
        exitPrice: parsedExit,
        riskAmount: parsedRisk,
        positionSize: parsedSize,
        sizeUnit: parsedSize !== null ? execution.sizeUnit || "lots" : null,
        contractMultiplier: parsedMult,
        accountEquityAtEntry: parsedEquity,
        rMultiple: parsedR,
        netPnl: parsedPnl,
        setupTags: [],
        metadata: {
          market: resolveDefaultTradeMarket(assetClass),
          dailyPlanId: hasLinkedPlan ? dailyPlanId : undefined,
          planAdherence: resolvedAdherence,
          planAdherenceNote: hasLinkedPlan ? planAdherenceNote.trim() || undefined : undefined,
          playbookId: playbookId || undefined,
          playbookChecklistChecked: playbookId ? playbookChecklistChecked : undefined,
          tradingRulesChecked: tradingRulesChecked.length > 0 ? tradingRulesChecked : undefined,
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
      await queryClient.invalidateQueries({ queryKey: ["notifications"] })
      await queryClient.invalidateQueries({ queryKey: ["plans"] })
      await queryClient.invalidateQueries({ queryKey: ["playbooks"] })
      await queryClient.invalidateQueries({ queryKey: ["reviews-ritual"] })
      notify(
        isEdit
          ? locale === "id" ? "Perubahan jurnal tersimpan." : "Trade changes saved."
          : submitForReview
            ? locale === "id" ? "Jurnal disimpan & masuk antrean review mentor." : "Trade saved and submitted for mentor review."
            : locale === "id" ? "Jurnal trading tersimpan." : "Trade journal saved.",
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

  if (isEdit && existingQuery.isError) {
    return (
      <ErrorState
        message={t.common.errorGeneric}
        onRetry={() => existingQuery.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const assetOptions: { value: AssetClass; label: string }[] = [
    { value: "forex", label: t.journal.forexAsset },
    { value: "commodities", label: t.journal.commoditiesAsset },
    { value: "indices", label: t.journal.indicesAsset },
    { value: "crypto", label: t.journal.cryptoAsset }
  ]

  const parsedRPreview = rMultiple.trim() !== "" && !Number.isNaN(Number(rMultiple)) ? Number(rMultiple) : null

  return (
    <BlurFade className="mx-auto max-w-4xl space-y-6 pb-10">
      <MagicPageHeader
        eyebrow="ΦARK · EXECUTION ENTRY"
        title={
          isEdit
            ? locale === "id"
              ? `Ubah Jurnal ${symbol}`
              : `Edit Trade ${symbol}`
            : t.desk.logNewTrade
        }
        description={
          locale === "id"
            ? "Rekam hasil eksekusi, kepatuhan Daily Plan, tesis setup, dan jejak chart top-down."
            : "Log execution metrics, Daily Plan adherence, setup thesis, and top-down charts."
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
                ? "Instrumen futures, arah posisi, realisasi R, dan struktur risiko."
                : "Futures instrument, direction, realized R, and position risk."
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
              <Field label={locale === "id" ? "Simbol" : "Symbol"} htmlFor="trade-symbol" required>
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

            <JournalExecutionFields
              locale={locale}
              value={execution}
              onChange={(patch) => setExecution((prev) => ({ ...prev, ...patch }))}
            />
          </div>
        </Card>

        <JournalDailyPlanSection
          locale={locale}
          isLoading={activeDailyQuery.isLoading}
          activePlanMatch={activePlanMatch}
          recentDailyPlans={recentDailyPlans}
          dailyPlanId={dailyPlanId}
          planAdherence={planAdherence}
          planAdherenceNote={planAdherenceNote}
          onSelectPlan={(val) => {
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
              setPlanAdherenceNote("")
            }
          }}
          onChangeAdherence={setPlanAdherence}
          onChangeAdherenceNote={setPlanAdherenceNote}
        />

        <JournalPlaybookSection
          locale={locale}
          playbooks={playbooksQuery.data?.playbooks ?? []}
          playbookId={playbookId}
          playbookChecklistChecked={playbookChecklistChecked}
          tradingRules={myProfileQuery.data?.profile.tradingRules ?? []}
          tradingRulesChecked={tradingRulesChecked}
          onSelectPlaybook={(nextId) => {
            setPlaybookId(nextId)
            setPlaybookChecklistChecked([])
          }}
          onTogglePlaybookItem={(item) =>
            setPlaybookChecklistChecked((prev) =>
              prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
            )
          }
          onToggleTradingRule={(ruleId) =>
            setTradingRulesChecked((prev) =>
              prev.includes(ruleId) ? prev.filter((x) => x !== ruleId) : [...prev, ruleId]
            )
          }
        />

        <JournalThesisSection
          locale={locale}
          labels={t.journal}
          bias={bias}
          narrative={narrative}
          confluence={confluence}
          executionPsychology={executionPsychology}
          postExecutionNotes={postExecutionNotes}
          onChangeBias={setBias}
          onChangeNarrative={setNarrative}
          onChangeConfluence={setConfluence}
          onChangeExecutionPsychology={setExecutionPsychology}
          onChangePostExecutionNotes={setPostExecutionNotes}
        />

        <JournalChartsSection
          locale={locale}
          chartsTitle={t.journal.chartsTitle}
          uploadHint={t.journal.uploadHint}
          charts={charts}
          activePasteTier={activePasteTier}
          draggingTier={draggingTier}
          uploadingTier={uploadingTier}
          onSelectPasteTier={setActivePasteTier}
          onSetDraggingTier={setDraggingTier}
          onFilesForTier={handleFilesForTier}
          onUpdateChart={(idx, patch) =>
            setCharts((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)))
          }
          onMoveChart={moveChartWithinTier}
          onRemoveChart={(idx) => setCharts((prev) => prev.filter((_, i) => i !== idx))}
        />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            disabled={saving || uploadingTier !== null}
          >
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
