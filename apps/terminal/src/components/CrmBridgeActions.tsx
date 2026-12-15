import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowSquareOut, CheckCircle, ClipboardText, Notebook, WarningCircle } from "@phosphor-icons/react"
import {
  computeAutoFxNotionalUsd,
  type AssetClass, type PlanBias, type PlanPeriodType, type TradeDirection, type TradeDeskSnapshot, type TradeWatchSnapshot
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  crmApi, watchI101Api,
  type AssetImpactItem, type CreateCrmTradePayload, type CrmTradeJournalItem, type CrmTradingPlanItem
} from "@/lib/api"
import { formatPrice, formatSigned, humanizeStatusToken } from "@/lib/format"
import { useLiveFxSpotRates } from "@/lib/fxSpotRates"
import { buildHubUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import {
  buildWatchSnapshotPayload,
  normalizeDecisionSheetResponse,
  resolveBridgeStopPrefill,
  type NormalizedActionSheetRow
} from "@/workspaces/overview/dailyActionSheetHelpers"
import { resolveCrmSymbolMapping } from "@/workspaces/quant/quantWhatIfHelpers"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  CrmBridgeModal,
  EMPTY_CRM_SIZING_DRAFT,
  getDefaultContractMultiplier,
  getDefaultSizeUnit,
  parseOptionalNumInput,
  type CrmBridgeSizingDraft
} from "./CrmBridgeModal"

export type CrmTradeMarketLabel = "forex" | "crypto" | "futures"

export interface CrmBridgeSizingPrefill {
  readonly direction?: TradeDirection
  readonly entryPrice?: number | null
  readonly stopLoss?: number | null
  readonly takeProfit?: number | null
  readonly riskAmount?: number | null
  readonly positionSize?: number | null
  readonly sizeUnit?: string | null
  readonly contractMultiplier?: number | null
  readonly accountEquityAtEntry?: number | null
}

export function mapWatchGroupToAssetClass(group: AssetImpactItem["group"]): AssetClass {
  if (group === "FX" || group === "FX_CROSS") return "forex"
  if (group === "INDICES") return "indices"
  if (group === "CRYPTO") return "crypto"
  return "commodities"
}

export function mapWatchGroupToMarket(group: AssetImpactItem["group"] | string): CrmTradeMarketLabel {
  const norm = String(group ?? "").trim().toUpperCase()
  if (norm === "FX" || norm === "FX_MAJOR" || norm === "FX_CROSS" || norm === "FOREX") return "forex"
  if (norm === "CRYPTO") return "crypto"
  return "futures"
}

export function resolveSnapshotDivergenceClass(
  rawDivergenceClass: string | null | undefined,
  score20d: number | null | undefined
): string | null {
  const trimmed = typeof rawDivergenceClass === "string" ? rawDivergenceClass.trim() : ""
  if (!trimmed) return null
  const upper = trimmed.toUpperCase()
  const hasScore = typeof score20d === "number" && Number.isFinite(score20d)
  if (upper === "ALIGNED_BEARISH") {
    if (hasScore && score20d >= 20) return "OPPOSING_BEARISH_FLOW"
    if (hasScore && score20d <= -20) return "ALIGNED_BEARISH"
    return "BEARISH_FLOW"
  }
  if (upper === "ALIGNED_BULLISH") {
    if (hasScore && score20d <= -20) return "OPPOSING_BULLISH_FLOW"
    if (hasScore && score20d >= 20) return "ALIGNED_BULLISH"
    return "BULLISH_FLOW"
  }
  return upper
}

export function buildPrefilledSizingDraft(
  asset: AssetImpactItem,
  entryRef: number | null,
  stopLossRef: number | null,
  prefill?: CrmBridgeSizingPrefill | null
): CrmBridgeSizingDraft {
  const resolvedEntry = prefill?.entryPrice ?? entryRef
  const resolvedStop = prefill?.stopLoss ?? stopLossRef
  const priceDigits =
    resolvedEntry !== null && Math.abs(resolvedEntry) < 20
      ? 5
      : resolvedEntry !== null && Math.abs(resolvedEntry) < 500
        ? 3
        : 2
  const qtyDigits = asset.group === "CRYPTO" ? 4 : 3
  const fmt = (val: number | null | undefined, digits: number) =>
    typeof val === "number" && Number.isFinite(val) ? String(Number(val.toFixed(digits))) : ""
  const mult =
    typeof prefill?.contractMultiplier === "number" &&
    Number.isFinite(prefill.contractMultiplier) &&
    prefill.contractMultiplier > 0
      ? prefill.contractMultiplier
      : getDefaultContractMultiplier(asset.symbol)
  return {
    ...EMPTY_CRM_SIZING_DRAFT,
    entryPrice: fmt(resolvedEntry, priceDigits),
    stopLoss: fmt(resolvedStop, priceDigits),
    takeProfit: fmt(prefill?.takeProfit, priceDigits),
    riskAmount: fmt(prefill?.riskAmount, 2),
    positionSize: fmt(prefill?.positionSize, qtyDigits),
    sizeUnit: prefill?.sizeUnit || getDefaultSizeUnit(asset.group),
    contractMultiplier: String(mult),
    accountEquityAtEntry: fmt(prefill?.accountEquityAtEntry, 2)
  }
}

export function useCrmSync() {
  const plansQuery = useQuery({
    queryKey: ["crm", "plans", "mine"],
    queryFn: async () => {
      try {
        return await crmApi.listMyPlans()
      } catch {
        return { currentPeriods: { daily: "", weekly: "", monthly: "" }, plans: [] as readonly CrmTradingPlanItem[] }
      }
    },
    staleTime: 2 * 60_000,
    retry: false
  })
  const journalQuery = useQuery({
    queryKey: ["crm", "journal", "list"],
    queryFn: async () => {
      try {
        return await crmApi.listJournal()
      } catch {
        return { trades: [] as readonly CrmTradeJournalItem[] }
      }
    },
    staleTime: 2 * 60_000,
    retry: false
  })
  const activePlans = useMemo(() => {
    const cur = plansQuery.data?.currentPeriods
    return (plansQuery.data?.plans ?? []).filter((p) => {
      if (p.reviewOutcome !== "pending") return false
      if (!cur) return true
      if (p.periodType === "daily") return p.periodKey === cur.daily
      if (p.periodType === "weekly") return p.periodKey === cur.weekly
      return p.periodKey === cur.monthly
    })
  }, [plansQuery.data])
  const openTrades = useMemo(
    () => (journalQuery.data?.trades ?? []).filter((tr) => tr.closedAt === null),
    [journalQuery.data]
  )
  return { activePlans, openTrades, isLoading: plansQuery.isPending || journalQuery.isPending }
}

export interface CrmAssetSyncStatus {
  readonly activePlans: readonly CrmTradingPlanItem[]
  readonly openTrades: readonly CrmTradeJournalItem[]
  readonly hasActive: boolean
  readonly hasConflict: boolean
  readonly severity: "none" | "aligned" | "warn" | "danger"
  readonly summaryId: string
  readonly summaryEn: string
}

export function evaluateCrmSyncForAsset(
  symbol: string,
  verdict: AssetImpactItem["verdict"],
  hasVeto: boolean,
  activePlans: readonly CrmTradingPlanItem[],
  openTrades: readonly CrmTradeJournalItem[]
): CrmAssetSyncStatus {
  const sym = resolveCrmSymbolMapping(symbol).asset
  const matchedPlanEntries = activePlans
    .map((plan) => ({ plan, mapped: resolveCrmSymbolMapping(plan.symbol) }))
    .filter((entry) => entry.mapped.asset === sym)
  const matchedTradeEntries = openTrades
    .map((trade) => ({ trade, mapped: resolveCrmSymbolMapping(trade.symbol) }))
    .filter((entry) => entry.mapped.asset === sym)
  const matchedPlans = matchedPlanEntries.map((entry) => entry.plan)
  const matchedTrades = matchedTradeEntries.map((entry) => entry.trade)
  if (matchedPlans.length === 0 && matchedTrades.length === 0) {
    return { activePlans: [], openTrades: [], hasActive: false, hasConflict: false, severity: "none", summaryId: "", summaryEn: "" }
  }
  const hasLongExposure =
    matchedTradeEntries.some(({ trade, mapped }) => (mapped.sign === -1 ? trade.direction === "short" : trade.direction === "long")) ||
    matchedPlanEntries.some(({ plan, mapped }) => (mapped.sign === -1 ? plan.bias === "bearish" : plan.bias === "bullish"))
  const hasShortExposure =
    matchedTradeEntries.some(({ trade, mapped }) => (mapped.sign === -1 ? trade.direction === "long" : trade.direction === "short")) ||
    matchedPlanEntries.some(({ plan, mapped }) => (mapped.sign === -1 ? plan.bias === "bullish" : plan.bias === "bearish"))
  const fightsVeto = hasVeto && hasLongExposure
  const fightsHeadwind = verdict === "HEADWIND" && hasLongExposure
  const fightsTailwind = verdict === "TAILWIND" && hasShortExposure
  if (fightsVeto) {
    return {
      activePlans: matchedPlans, openTrades: matchedTrades, hasActive: true, hasConflict: true, severity: "danger",
      summaryId: `Open Trade / Plan Long ${sym} melawan Proteksi Risiko Kripto aktif.`,
      summaryEn: `Active Long Trade / Plan on ${sym} conflicts with live Crypto Risk Guardrail.`
    }
  }
  if (fightsHeadwind || fightsTailwind) {
    return {
      activePlans: matchedPlans, openTrades: matchedTrades, hasActive: true, hasConflict: true, severity: "warn",
      summaryId: fightsHeadwind
        ? `Open Trade / Plan Long ${sym} kini berhadapan dengan HEADWIND makro baru.`
        : `Open Trade / Plan Short ${sym} kini melawan TAILWIND makro baru.`,
      summaryEn: fightsHeadwind
        ? `Active Long Trade / Plan on ${sym} now faces a fresh macro HEADWIND.`
        : `Active Short Trade / Plan on ${sym} now opposes a fresh macro TAILWIND.`
    }
  }
  return {
    activePlans: matchedPlans, openTrades: matchedTrades, hasActive: true, hasConflict: false, severity: "aligned",
    summaryId: `Plan / Trade Aktif (${matchedTrades.length} trade · ${matchedPlans.length} plan) searah makro.`,
    summaryEn: `Active Plan / Trade (${matchedTrades.length} trade · ${matchedPlans.length} plan) aligned with macro.`
  }
}

export function CrmReverseSyncPill({
  status,
  compact = false
}: {
  readonly status: CrmAssetSyncStatus
  readonly compact?: boolean
}) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  if (!status.hasActive) return null
  if (compact) {
    const variant = status.severity === "danger" ? "loss" : status.severity === "warn" ? "warn" : "phi"
    return (
      <Badge variant={variant} className="gap-1 text-[9px]">
        {status.hasConflict && <WarningCircle size={10} weight="fill" />}
        <span>{status.hasConflict ? (isId ? "Konflik Plan" : "Plan Conflict") : (isId ? "Plan Aktif" : "Active Plan")}</span>
      </Badge>
    )
  }
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-xs",
        status.severity === "danger"
          ? "border-[var(--semantic-loss)]/55 bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
          : status.severity === "warn"
            ? "border-[var(--semantic-warn)]/55 bg-[var(--semantic-warn-soft)]/50 text-[var(--semantic-warn)]"
            : "border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/30 text-foreground"
      )}
    >
      <div className="flex items-center gap-2">
        {status.hasConflict ? (
          <WarningCircle size={15} weight="fill" className="shrink-0" />
        ) : (
          <CheckCircle size={15} weight="fill" className="shrink-0 text-[var(--accent-phi)]" />
        )}
        <div>
          <span className="font-mono-num mr-1.5 text-[10px] font-semibold uppercase">
            {isId ? "Open Trade / Plan Aktif:" : "Active Open Trade / Plan:"}
          </span>
          <span className="font-medium">{isId ? status.summaryId : status.summaryEn}</span>
        </div>
      </div>
      <a href={buildHubUrl()} target="_blank" rel="noreferrer" className="font-mono-num inline-flex items-center gap-1 text-[11px] underline">
        <span>ΦARK Hub</span>
        <ArrowSquareOut size={11} />
      </a>
    </div>
  )
}

type CrmWatchSnapshotWithAssetClass = TradeWatchSnapshot & {
  readonly assetClass?: AssetClass
}

type CrmTradeMetadataWithWatch = CreateCrmTradePayload["metadata"] & {
  readonly watchSnapshot?: CrmWatchSnapshotWithAssetClass | null
  readonly deskSnapshot?: TradeDeskSnapshot | null
}

interface CrmBridgeActionsProps {
  readonly asset: AssetImpactItem
  readonly liveScore: number
  readonly liveVerdict: AssetImpactItem["verdict"]
  readonly regimeScore: number | null
  readonly quadrant: string | null
  readonly keyLevelsHint?: string | null
  readonly actionRow?: NormalizedActionSheetRow | null
  readonly compactJournalOnly?: boolean
  readonly sizingPrefill?: CrmBridgeSizingPrefill | null
  readonly fxSpotRates?: Readonly<Record<string, number>> | null
  readonly triggerLabelId?: string
  readonly triggerLabelEn?: string
  readonly triggerVariant?: "phi" | "outline" | "secondary"
  readonly deskSnapshot?: () => TradeDeskSnapshot
}

export function CrmBridgeActions({
  asset,
  liveScore,
  liveVerdict,
  regimeScore,
  quadrant,
  keyLevelsHint,
  actionRow: explicitActionRow,
  compactJournalOnly = false,
  sizingPrefill = null,
  fxSpotRates: explicitFxSpotRates = null,
  triggerLabelId,
  triggerLabelEn,
  triggerVariant = "outline",
  deskSnapshot: buildDeskSnapshot
}: CrmBridgeActionsProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()
  const fxSpotRates = useLiveFxSpotRates(explicitFxSpotRates)

  const decisionSheetQuery = useQuery({
    queryKey: ["watch", "i101", "decision-sheet"],
    queryFn: () => watchI101Api.decisionSheet(),
    staleTime: 60_000,
    retry: false,
    enabled: !explicitActionRow
  })

  const resolvedActionRow = useMemo(() => {
    if (explicitActionRow) return explicitActionRow
    if (!decisionSheetQuery.data) return null
    const sheet = normalizeDecisionSheetResponse(decisionSheetQuery.data, {
      regimeScore,
      quadrant
    })
    return sheet.items.find((row) => row.symbol === asset.symbol) ?? null
  }, [explicitActionRow, decisionSheetQuery.data, regimeScore, quadrant, asset.symbol])

  const [mode, setMode] = useState<"plan" | "journal" | null>(null)
  const [periodType, setPeriodType] = useState<PlanPeriodType>("weekly")
  const [bias, setBias] = useState<PlanBias>("neutral")
  const [direction, setDirection] = useState<TradeDirection>("long")
  const [narrative, setNarrative] = useState("")
  const [keyLevels, setKeyLevels] = useState("")
  const [invalidation, setInvalidation] = useState("")
  const [executionTrigger, setExecutionTrigger] = useState("")
  const [submitForReview, setSubmitForReview] = useState(false)
  const [sizing, setSizing] = useState<CrmBridgeSizingDraft>(EMPTY_CRM_SIZING_DRAFT)
  const [stopLossHint, setStopLossHint] = useState<string | null>(null)
  const [capturedAt, setCapturedAt] = useState<string>(() => new Date().toISOString())
  const [capturedDeskSnapshot, setCapturedDeskSnapshot] = useState<TradeDeskSnapshot | null>(null)
  const [feedback, setFeedback] = useState<{ readonly kind: "ok" | "err"; readonly msg: string } | null>(null)

  const liveWatchSnapshot = useMemo<CrmWatchSnapshotWithAssetClass>(() => {
    const base = buildWatchSnapshotPayload({
      asset,
      direction,
      liveScore,
      regimeScore,
      quadrant,
      actionRow: resolvedActionRow,
      capturedAt
    })
    return {
      ...base,
      assetClass: mapWatchGroupToAssetClass(asset.group),
      divergenceClass: resolveSnapshotDivergenceClass(base.divergenceClass, base.score20d)
    }
  }, [asset, direction, liveScore, regimeScore, quadrant, resolvedActionRow, capturedAt])

  const marketLabel = mapWatchGroupToMarket(asset.group)

  const buildMacroNarrative = () => {
    const topDrivers = asset.drivers.slice(0, 3).map((d) => `${d.label} (${d.reading})`)
    const topShapley = [...(asset.active_drivers_now?.factors ?? [])]
      .filter((f) => typeof f.shapley_r2_pct === "number" && Number.isFinite(f.shapley_r2_pct))
      .sort((a, b) => b.shapley_r2_pct - a.shapley_r2_pct)
      .slice(0, 2)
      .map((f) => `${f.label} ${f.shapley_r2_pct.toFixed(1)}% R²`)
    const fast = asset.fast_daily_bias
    const verdictLabel = humanizeStatusToken(liveVerdict)
    const fastLabel = fast ? `${humanizeStatusToken(fast.verdict)} (${formatSigned(fast.score, 0)})` : "N/A"
    const quadrantLabel = quadrant ? humanizeStatusToken(quadrant) : "N/A"
    const gateNote = asset.crypto_risk_context
      ? `Crypto Risk Guardrail: ${humanizeStatusToken(asset.crypto_risk_context.posture)}${asset.crypto_risk_context.veto_active ? " (Veto Active)" : ""}`
      : asset.metals_regime_context
        ? `Metals Defensive Overlay: ${asset.metals_regime_context.defensive_long_overlay_active ? "Active" : "Baseline"}`
        : "Risk Gates: Clear"
    const totalR2Text =
      typeof asset.active_drivers_now?.total_r2_pct === "number" &&
      Number.isFinite(asset.active_drivers_now.total_r2_pct)
        ? `${asset.active_drivers_now.total_r2_pct.toFixed(1)}% total${topShapley.length > 0 ? ` (${topShapley.join(", ")})` : ""}`
        : "N/A"
    return [
      `[ΦARK WATCH Snapshot · ${asset.symbol} · ${humanizeStatusToken(marketLabel)} · EOD ${asset.price_eod?.as_of ?? "latest"}]`,
      `Macro Backdrop: Regime ${regimeScore !== null ? formatSigned(regimeScore, 2) : "N/A"} · Dalio Quadrant ${quadrantLabel}`,
      `Horizon Verdict: 20D PIT ${verdictLabel} (${formatSigned(liveScore, 0)}) vs 1–5D Fast ${fastLabel}`,
      `Top Drivers: ${topDrivers.join(" | ") || "N/A"}`,
      `Exact Shapley R²: ${totalR2Text}`,
      gateNote
    ].join("\n")
  }

  const openModal = (nextMode: "plan" | "journal") => {
    const row = resolvedActionRow
    const defaultBias: PlanBias =
      row?.direction === "LONG" ? "bullish"
        : row?.direction === "SHORT" ? "bearish"
          : liveVerdict === "TAILWIND" ? "bullish"
            : liveVerdict === "HEADWIND" ? "bearish" : "neutral"
    const defaultDir: TradeDirection =
      sizingPrefill?.direction ??
      (row?.direction === "SHORT" ? "short"
        : row?.direction === "LONG" ? "long"
          : liveVerdict === "HEADWIND" ? "short" : "long")
    setBias(defaultBias)
    setDirection(defaultDir)
    setCapturedAt(new Date().toISOString())
    setCapturedDeskSnapshot(buildDeskSnapshot ? buildDeskSnapshot() : null)
    setNarrative(buildMacroNarrative())
    const range52wText =
      typeof asset.price_eod?.range_52w_pos_pct === "number" &&
      Number.isFinite(asset.price_eod.range_52w_pos_pct)
        ? `${asset.price_eod.range_52w_pos_pct.toFixed(0)}%`
        : "N/A"
    setKeyLevels(
      keyLevelsHint ||
        (asset.price_eod ? `EOD Close ${formatPrice(asset.price_eod.close)} · 52W Pos ${range52wText}` : "")
    )
    const entryRef = sizingPrefill?.entryPrice ?? row?.entryTrigger ?? asset.price_eod?.close ?? null
    const stopPrefill = resolveBridgeStopPrefill({
      asset,
      direction: defaultDir,
      entryPrice: entryRef,
      liveVerdict,
      actionRow: row
    })
    const resolvedStop = sizingPrefill?.stopLoss ?? stopPrefill.stopLoss
    setStopLossHint(sizingPrefill?.stopLoss != null ? "VolSizing 1.5× True-ATR" : stopPrefill.hint)
    setInvalidation(
      resolvedStop !== null
        ? `${formatPrice(resolvedStop, entryRef ?? undefined)}${row?.invalidationReason ? ` (${row.invalidationReason})` : ""}`
        : liveVerdict === "TAILWIND"
          ? isId
            ? "Batal jika skor 20D turun ke HEADWIND atau struktur swing low ditembus."
            : "Invalidated if 20D score flips to HEADWIND or swing low breaks."
          : isId
            ? "Batal jika skor 20D berbalik TAILWIND atau swing high ditembus."
            : "Invalidated if 20D score flips to TAILWIND or swing high breaks."
    )
    setExecutionTrigger(
      row?.entryTrigger !== null && row?.entryTrigger !== undefined
        ? `${formatPrice(row.entryTrigger)} · ${row.horizon} (${row.maxRiskScalar.toFixed(2)}×)`
        : isId
          ? "Konfirmasi LTF setelah 1–5D Fast Bias searah dengan 20D PIT dan bebas rilis HIGH-Impact."
          : "LTF confirmation once 1–5D Fast Bias aligns with 20D PIT outside HIGH-impact release windows."
    )
    setSizing(buildPrefilledSizingDraft(asset, entryRef, resolvedStop, sizingPrefill))
    setFeedback(null)
    setMode(nextMode)
  }

  const handleDirectionChange = (nextDir: TradeDirection) => {
    setDirection(nextDir)
    const currentEntry = parseOptionalNumInput(sizing.entryPrice) ?? asset.price_eod?.close ?? null
    const stopPrefill = resolveBridgeStopPrefill({
      asset,
      direction: nextDir,
      entryPrice: currentEntry,
      liveVerdict,
      actionRow: resolvedActionRow
    })
    setStopLossHint(stopPrefill.hint)
    if (stopPrefill.stopLoss !== null) {
      setSizing((prev) => ({ ...prev, stopLoss: String(stopPrefill.stopLoss) }))
    }
  }

  const planMutation = useMutation({
    mutationFn: crmApi.createPlan,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm", "plans"] })
      setFeedback({
        kind: "ok",
        msg: isId
          ? `Tersimpan ke ${periodType.toUpperCase()} Plan ΦARK Hub untuk ${asset.symbol}.`
          : `Saved to ΦARK Hub ${periodType.toUpperCase()} Plan for ${asset.symbol}.`
      })
    },
    onError: (err) => {
      setFeedback({
        kind: "err",
        msg: err instanceof Error ? err.message : isId ? "Gagal menyimpan plan." : "Failed to save plan."
      })
    }
  })

  const journalMutation = useMutation({
    mutationFn: crmApi.createTrade,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm", "journal"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "i101", "decision-sheet"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "i101", "cro-portfolio-risk"] })
      setFeedback({
        kind: "ok",
        msg: isId
          ? `Trade dan konteks makro ${asset.symbol} tercatat di Jurnal ΦARK Hub.`
          : `Trade and macro context for ${asset.symbol} logged to ΦARK Hub Journal.`
      })
    },
    onError: (err) => {
      setFeedback({
        kind: "err",
        msg: err instanceof Error ? err.message : isId ? "Gagal mencatat trade." : "Failed to log trade."
      })
    }
  })

  const handleSubmit = () => {
    const assetClass = mapWatchGroupToAssetClass(asset.group)
    if (mode === "plan") {
      planMutation.mutate({
        periodType,
        assetClass,
        symbol: asset.symbol,
        bias,
        narrative: narrative.trim(),
        keyLevels: keyLevels.trim() || null,
        invalidation: invalidation.trim() || null,
        executionTrigger: executionTrigger.trim() || null
      })
    } else if (mode === "journal") {
      const tags = [
        "watch-bridge",
        marketLabel,
        liveVerdict.toLowerCase(),
        ...(quadrant ? [quadrant.toLowerCase().replace(/\s+/g, "-")] : [])
      ]
      const entryPrice = parseOptionalNumInput(sizing.entryPrice)
      const stopLoss = parseOptionalNumInput(sizing.stopLoss)
      const takeProfit = parseOptionalNumInput(sizing.takeProfit)
      const riskAmount = parseOptionalNumInput(sizing.riskAmount)
      const positionSize = parseOptionalNumInput(sizing.positionSize)
      const parsedMultiplier = parseOptionalNumInput(sizing.contractMultiplier)
      const contractMultiplier =
        parsedMultiplier !== null && parsedMultiplier > 0
          ? parsedMultiplier
          : getDefaultContractMultiplier(asset.symbol)
      const notionalValue =
        entryPrice !== null && entryPrice > 0 && positionSize !== null && positionSize > 0
          ? computeAutoFxNotionalUsd(asset.symbol, entryPrice, positionSize, contractMultiplier, null, fxSpotRates)
          : null
      const accountEquityAtEntry = parseOptionalNumInput(sizing.accountEquityAtEntry)
      const metadata: CrmTradeMetadataWithWatch = {
        market: marketLabel,
        bias: `${humanizeStatusToken(marketLabel)} · ${liveVerdict} (${formatSigned(liveScore, 0)}) · ${quadrant ?? "Macro"}`,
        narrative: narrative.trim(),
        confluence: keyLevels.trim() || undefined,
        watchSnapshot: liveWatchSnapshot,
        ...(capturedDeskSnapshot ? { deskSnapshot: capturedDeskSnapshot } : {})
      }
      journalMutation.mutate({
        assetClass,
        symbol: asset.symbol,
        direction,
        entryPrice,
        stopLoss,
        takeProfit,
        riskAmount,
        positionSize,
        sizeUnit: positionSize !== null ? sizing.sizeUnit || getDefaultSizeUnit(asset.group) : null,
        contractMultiplier: positionSize !== null ? contractMultiplier : null,
        notionalValue,
        accountEquityAtEntry,
        setupTags: tags,
        submitForReview,
        metadata
      })
    }
  }

  const isSubmitting = planMutation.isPending || journalMutation.isPending

  return (
    <>
      {compactJournalOnly ? (
        <Button
          variant={triggerVariant}
          size="xs"
          onClick={() => openModal("journal")}
          className="min-h-[32px] gap-1 whitespace-nowrap sm:min-h-7"
        >
          <Notebook size={12} />
          <span>{isId ? (triggerLabelId ?? "Log CRM") : (triggerLabelEn ?? "Log to CRM")}</span>
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="phi" size="xs" onClick={() => openModal("plan")} className="gap-1.5">
            <ClipboardText size={13} />
            <span>{isId ? "Simpan ke Weekly Plan" : "Save to Weekly Plan"}</span>
          </Button>
          <Button variant="outline" size="xs" onClick={() => openModal("journal")} className="gap-1.5">
            <Notebook size={13} />
            <span>{isId ? "Log Trade + Konteks Makro" : "Log Trade + Macro Context"}</span>
          </Button>
        </div>
      )}

      <CrmBridgeModal
        mode={mode}
        onClose={() => setMode(null)}
        isId={isId}
        asset={asset}
        periodType={periodType}
        onPeriodTypeChange={setPeriodType}
        bias={bias}
        onBiasChange={setBias}
        direction={direction}
        onDirectionChange={handleDirectionChange}
        submitForReview={submitForReview}
        onSubmitForReviewChange={setSubmitForReview}
        narrative={narrative}
        onNarrativeChange={setNarrative}
        keyLevels={keyLevels}
        onKeyLevelsChange={setKeyLevels}
        invalidation={invalidation}
        onInvalidationChange={setInvalidation}
        executionTrigger={executionTrigger}
        onExecutionTriggerChange={setExecutionTrigger}
        sizing={sizing}
        onSizingChange={(patch) => setSizing((prev) => ({ ...prev, ...patch }))}
        fxSpotRates={fxSpotRates}
        watchSnapshot={liveWatchSnapshot}
        stopLossHint={stopLossHint}
        feedback={feedback}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
      />
    </>
  )
}
