import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  BookOpen,
  CalendarBlank,
  GitBranch,
  Minus,
  Scales,
  ShieldCheck,
  ShieldWarning,
  Star,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import {
  isModifiedFromDefault,
  WATCH_GLOSSARY,
  WATCH_PRESETS,
  type RecomputedAssetImpact
} from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatNumber, formatPrice, formatSigned } from "@/lib/format"
import { ASSET_GROUPS_ORDER, buildWikiUrl, findNavItem, type PageId } from "@/lib/navigation"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import { cn } from "@/lib/utils"
import { PresetControlBar } from "@/components/PresetControlBar"
import {
  RichMetricChart,
  type ChartReferenceLevel,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { CollapsibleDeepDive } from "@/components/CollapsibleDeepDive"
import { DailyAssetStoryCard } from "@/components/DailyAssetStoryCard"
import {
  CrmBridgeActions,
  CrmReverseSyncPill,
  evaluateCrmSyncForAsset,
  useCrmSync
} from "@/components/CrmBridgeActions"
import { VolSizingCard } from "@/components/VolSizingCard"
import { MicroGlossaryTerm } from "@/components/MicroGlossaryTerm"
import {
  getNextHighImpactEvent,
  PreEventExposureBadge
} from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"

const ASSET_MACRO_OVERLAY_IDS = [
  "FRED:DFII10",
  "FRED:DTWEXBGS",
  "FRED:DGS2",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "FRED:T10Y3M",
  "PRICE:CL1",
  "PRICE:HG1"
] as const

const SYMBOL_TO_CME_OPT_CODE: Readonly<Record<string, string>> = {
  XAUUSD: "437",
  XAGUSD: "458",
  HG1: "438",
  ES1: "133",
  NQ1: "146",
  YM1: "318",
  EURUSD: "58",
  GBPUSD: "42",
  BTCUSD: "8478"
}

function canonicalAssetToRecomputed(asset: AssetImpactItem): RecomputedAssetImpact {
  return {
    symbol: asset.symbol,
    name: asset.name,
    group: asset.group,
    presetId: "swing_20d_default",
    isModified: false,
    modifiedCount: 0,
    score: asset.score,
    verdict: asset.verdict,
    baselineScore: asset.score,
    baselineVerdict: asset.verdict,
    deltaFromBaseline: 0,
    tailwindCount: asset.tailwind_count,
    headwindCount: asset.headwind_count,
    verdictId: asset.verdict_id,
    verdictEn: asset.verdict_en,
    riskGateOverridden: false,
    baselineRiskGateActive: Boolean(
      asset.crypto_risk_context?.veto_active ||
        asset.metals_regime_context?.defensive_long_overlay_active
    ),
    overriddenGates: [],
    drivers: asset.drivers.map((d) => ({
      id: d.id,
      domain: d.domain,
      label: d.label,
      reading: d.reading,
      impact: d.impact > 0 ? 1 : d.impact < 0 ? -1 : 0,
      baseWeight: d.weight,
      effectiveWeight: d.weight,
      disabled: false,
      recomputedFromRaw: false,
      riskGateOverridden: false,
      reasonId: d.reason_id,
      reasonEn: d.reason_en,
      linkSeries: d.link_series ?? null,
      linkWorkspace: d.link_workspace ?? null
    }))
  }
}

function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

function resolveDriverPage(
  linkWorkspace: string | null | undefined,
  linkSeries: string | null | undefined,
  domain: string
): PageId | null {
  const sid = (linkSeries ?? "").toUpperCase()
  if (sid.includes("DFII") || sid.includes("T10Y") || sid.includes("ACMTP")) return "macro_curve"
  if (sid.includes("DGS2") || sid.includes("DFF") || sid.includes("FEDWATCH")) return "macro_rates"
  if (sid.includes("CPI") || sid.includes("PCE") || sid.includes("GSCPI") || sid.includes("COPPER")) return "macro_inflation"
  if (sid.includes("ICSA") || sid.includes("CFNAI") || sid.includes("SAHM") || sid.includes("UNRATE")) return "macro_growth"
  if (sid.includes("WALCL") || sid.includes("WRESBAL") || sid.includes("RRP") || sid.includes("NET_LIQ")) return "liq_global"
  if (sid.includes("SOFR") || sid.includes("IORB") || sid.includes("ANFCI") || sid.includes("SRF")) return "liq_plumbing"
  if (sid.includes("TGA") || sid.includes("DEBT") || sid.includes("AUCTION")) return "liq_fiscal"
  if (sid.includes("BAML") || sid.includes("OAS") || sid.includes("CMDI") || sid.includes("EBP")) return "risk_credit"
  if (sid.includes("VIX") || sid.includes("MOVE") || sid.includes("SKEW") || sid.includes("GPRD") || sid.includes("DTWEX")) return "risk_vol"
  if (sid.includes("COT")) return "flow_cot"
  if (sid.includes("CME") || sid.includes("CVOL")) return "flow_cme"
  if (sid.includes("ETF") || sid.includes("PBOC") || sid.includes("LBMA") || sid.includes("LME")) return "flow_etf"
  if (sid.includes("FINRA") || sid.includes("BREADTH") || sid.includes("INSIDER")) return "flow_equity"
  if (sid.includes("OKX") || sid.includes("FUNDING") || sid.includes("CRYPTO")) return "flow_crypto"

  const dom = domain.toLowerCase()
  if (dom === "cot") return "flow_cot"
  if (dom === "futures_flow" || dom === "cme") return "flow_cme"
  if (dom === "etf_flows" || dom === "sovereign") return "flow_etf"
  if (dom === "finra" || dom === "insider" || dom === "breadth") return "flow_equity"
  if (dom === "crypto_deriv") return "flow_crypto"
  if (dom === "calendar") return "events_calendar"
  if (dom === "news") return "events_news"

  const ws = (linkWorkspace ?? "").toUpperCase()
  if (ws === "MACRO") return "macro_compass"
  if (ws === "FLOW") return "flow_cot"
  if (ws === "INTEL") return "events_news"
  return null
}

export function ImpactWorkspace() {
  const {
    locale,
    uiMode,
    activeSymbol,
    setActiveSymbol,
    setPage,
    openGlossary,
    openSeriesProvenance,
    calcParams,
    updateCalcParams,
    watchlist,
    toggleWatchlistSymbol
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const [groupFilter, setGroupFilter] = useState<string>("ALL")

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const futuresFlowQuery = useQuery({
    queryKey: ["watch", "flow", "futures_flow", "walls"],
    queryFn: async () => {
      try {
        return await watchApi.flowDomain("futures_flow", undefined, 40)
      } catch {
        return null
      }
    },
    staleTime: 10 * 60_000,
    retry: false
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const { activePlans, openTrades } = useCrmSync()

  const assets = impactQuery.data?.impact?.assets ?? []
  const selectedAsset = useMemo(
    () => assets.find((a) => a.symbol === activeSymbol) ?? assets[0] ?? null,
    [assets, activeSymbol]
  )

  const priceSeriesId = selectedAsset ? `PRICE:${selectedAsset.symbol}` : "PRICE:XAUUSD"
  const isPriceInMacroOverlays = (ASSET_MACRO_OVERLAY_IDS as readonly string[]).includes(priceSeriesId)

  const priceQuery = useQuery({
    queryKey: ["watch", "series-batch", "asset-price", priceSeriesId],
    queryFn: () => watchApi.seriesBatch([priceSeriesId], "MAX"),
    enabled: Boolean(selectedAsset) && !isPriceInMacroOverlays
  })

  const overlaysQuery = useQuery({
    queryKey: ["watch", "series-batch", "asset-macro-overlays"],
    queryFn: () => watchApi.seriesBatch(ASSET_MACRO_OVERLAY_IDS, "MAX"),
    staleTime: 10 * 60_000
  })

  const isCustomShapleyWindow =
    calcParams.shapleyWindowDays !== 90 || calcParams.shapleyHalfLifeDays !== 18

  const {
    data: computeData,
    isComputing,
    isError: isComputeError,
    refetch: refetchCompute
  } = useWatchCompute({
    symbol: selectedAsset?.symbol ?? null,
    forceEnabled: Boolean(selectedAsset && (!selectedAsset.active_drivers_now || isCustomShapleyWindow))
  })

  const recomputed = useMemo(() => {
    if (!selectedAsset) return null
    if (modified && computeData) {
      const matched = computeData.assets.find((a) => a.symbol === selectedAsset.symbol)
      if (matched) return matched
    }
    return canonicalAssetToRecomputed(selectedAsset)
  }, [selectedAsset, modified, computeData])

  const pricePoints = useMemo(() => {
    const fromBatch = isPriceInMacroOverlays
      ? (overlaysQuery.data?.series[priceSeriesId]?.points ?? [])
      : (priceQuery.data?.series[priceSeriesId]?.points ?? [])
    if (fromBatch.length >= 2) return fromBatch
    return selectedAsset?.price_eod?.sparkline_30d ?? []
  }, [isPriceInMacroOverlays, overlaysQuery.data?.series, priceQuery.data?.series, priceSeriesId, selectedAsset])

  const overlayOptions = useMemo<OverlaySeriesOption[]>(() => {
    const batch = overlaysQuery.data?.series
    if (!batch) return []
    const labels: Record<string, string> = {
      "FRED:DFII10": "10Y Real Yield (TIPS %)",
      "FRED:DTWEXBGS": "Broad USD Index",
      "FRED:DGS2": "US 2Y Treasury (%)",
      "FRED:BAMLH0A0HYM2": "HY Credit OAS (%)",
      "FRED:VIXCLS": "CBOE VIX",
      "FRED:T10Y3M": "10Y−3M Yield Curve (%)",
      "PRICE:CL1": "WTI Crude Oil (CL1)",
      "PRICE:HG1": "Copper Futures (HG1)"
    }
    const out: OverlaySeriesOption[] = []
    for (const id of ASSET_MACRO_OVERLAY_IDS) {
      if (id === priceSeriesId) continue
      const entry = batch[id]
      if (!entry || entry.points.length < 2) continue
      out.push({
        id,
        label: labels[id] ?? entry.meta?.name ?? id,
        unit: entry.meta?.unit ?? "",
        points: entry.points
      })
    }
    return out
  }, [overlaysQuery.data?.series, priceSeriesId])

  const foundationCards = useMemo<RawFoundationCardItem[]>(() => {
    const batch = overlaysQuery.data?.series
    if (!batch) return []
    const picks: readonly (readonly [string, string, string])[] = [
      ["FRED:DFII10", "10Y Real Yield", "%"],
      ["FRED:DTWEXBGS", "Broad USD", ""],
      ["FRED:BAMLH0A0HYM2", "HY Credit OAS", "%"],
      ["FRED:VIXCLS", "VIX Volatility", ""]
    ]
    return picks
      .map(([sid, label, unit]) => {
        const entry = batch[sid]
        const pts = entry?.points ?? []
        if (pts.length === 0) return null
        const latest = pts[pts.length - 1]
        const prev = pts[Math.max(0, pts.length - 21)]
        const diff = latest[1] - prev[1]
        return {
          id: sid,
          seriesId: sid,
          overlayId: sid,
          label,
          valueText: `${formatNumber(latest[1], 2)}${unit}`,
          deltaText: `20D ${formatSigned(diff, 2)}${unit}`,
          deltaPositive: isDeltaFavorable(sid, diff),
          ts: latest[0]
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [overlaysQuery.data?.series])

  const serverShapley =
    computeData?.shapley && computeData.shapley.symbol === selectedAsset?.symbol
      ? computeData.shapley.result
      : null

  const shapleyView = useMemo(() => {
    if (isCustomShapleyWindow && serverShapley) {
      return {
        source: "SIMULATED" as const,
        totalR2Pct: serverShapley.totalR2Pct,
        windowDays: serverShapley.windowDays,
        halfLifeDays: serverShapley.halfLifeDays,
        excludedOwnVol: serverShapley.excludedOwnVol,
        factors: serverShapley.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapleyR2Pct,
          ewmaBeta: f.ewmaBeta,
          rank: f.rank
        }))
      }
    }
    const canon = selectedAsset?.active_drivers_now
    if (canon) {
      return {
        source: "PIT" as const,
        totalR2Pct: canon.total_r2_pct,
        windowDays: canon.window_days,
        halfLifeDays: canon.half_life_days,
        excludedOwnVol: canon.excluded_own_vol,
        factors: canon.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapley_r2_pct,
          ewmaBeta: f.ewma_beta,
          rank: f.rank
        }))
      }
    }
    if (serverShapley) {
      return {
        source: "SIMULATED" as const,
        totalR2Pct: serverShapley.totalR2Pct,
        windowDays: serverShapley.windowDays,
        halfLifeDays: serverShapley.halfLifeDays,
        excludedOwnVol: serverShapley.excludedOwnVol,
        factors: serverShapley.factors.map((f) => ({
          id: f.id,
          label: f.label,
          shapleyR2Pct: f.shapleyR2Pct,
          ewmaBeta: f.ewmaBeta,
          rank: f.rank
        }))
      }
    }
    return null
  }, [selectedAsset, serverShapley, isCustomShapleyWindow])

  const toggleDriverDisabled = (driverId: string) => {
    const set = new Set(calcParams.disabledDrivers)
    if (set.has(driverId)) set.delete(driverId)
    else set.add(driverId)
    updateCalcParams({ disabledDrivers: Array.from(set) })
  }

  const setDriverWeight = (driverId: string, weight: number, baseWeight: number) => {
    const next = { ...calcParams.driverWeightOverrides }
    if (weight === baseWeight) {
      delete next[driverId]
    } else {
      next[driverId] = weight
    }
    updateCalcParams({ driverWeightOverrides: next })
  }

  const visiblePickerAssets = useMemo(
    () =>
      groupFilter === "ALL"
        ? assets
        : assets.filter((a) => a.group === groupFilter),
    [assets, groupFilter]
  )

  const cmeReferenceLevels = useMemo<ChartReferenceLevel[]>(() => {
    if (!selectedAsset) return []
    const optCode = SYMBOL_TO_CME_OPT_CODE[selectedAsset.symbol]
    if (!optCode) return []
    const summary = futuresFlowQuery.data?.summary as {
      readonly options_summary?: readonly {
        readonly product_code: string
        readonly call_wall: number | null
        readonly put_wall: number | null
        readonly max_pain?: number | null
      }[]
    } | null
    const row = summary?.options_summary?.find((o) => o.product_code === optCode)
    if (!row) return []
    const out: ChartReferenceLevel[] = []
    if (typeof row.call_wall === "number" && Number.isFinite(row.call_wall)) {
      out.push({ id: "cme_call_wall", label: "CME Call Wall", value: row.call_wall, color: "#34d399" })
    }
    if (typeof row.put_wall === "number" && Number.isFinite(row.put_wall)) {
      out.push({ id: "cme_put_wall", label: "CME Put Wall", value: row.put_wall, color: "#f87171" })
    }
    if (typeof row.max_pain === "number" && Number.isFinite(row.max_pain)) {
      out.push({ id: "cme_max_pain", label: "CME Max Pain", value: row.max_pain, color: "#d4b26a" })
    }
    return out
  }, [selectedAsset, futuresFlowQuery.data?.summary])

  const nextHighImpact = useMemo(
    () => getNextHighImpactEvent(impactQuery.data?.morningDigest?.today_events_wib?.events ?? []),
    [impactQuery.data?.morningDigest?.today_events_wib?.events]
  )

  if (impactQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (impactQuery.isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat data 14 aset" : "Failed to load 14-asset impact data"}
          </div>
          <div className="text-[var(--ink-secondary)]">
            {isId
              ? "Periksa koneksi API terminal lalu coba muat ulang."
              : "Check terminal API connectivity and retry."}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void impactQuery.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </Card>
    )
  }

  if (!selectedAsset || !recomputed) {
    return (
      <Card className="p-8 text-center text-xs text-[var(--ink-muted)]">
        {isId ? "Data 14 aset belum tersedia." : "14-asset data is not available yet."}
      </Card>
    )
  }

  const posDrivers = recomputed.drivers.filter((d) => !d.disabled && d.impact > 0)
  const negDrivers = recomputed.drivers.filter((d) => !d.disabled && d.impact < 0)
  const neutralOrOffDrivers = recomputed.drivers.filter((d) => d.disabled || d.impact === 0)
  const macroBackdrop = impactQuery.data?.impact?.macro_backdrop ?? null
  const crmSyncStatus = evaluateCrmSyncForAsset(
    selectedAsset.symbol,
    recomputed.verdict,
    Boolean(selectedAsset.crypto_risk_context?.veto_active),
    activePlans,
    openTrades
  )
  const keyLevelsHint =
    cmeReferenceLevels.length > 0
      ? cmeReferenceLevels.map((l) => `${l.label} ${formatPrice(l.value)}`).join(" · ")
      : null

  const seasonalAsset = workbenchQuery.data?.seasonality?.assets?.[selectedAsset.symbol] ?? null
  const seasonal15y = seasonalAsset?.windows?.["15Y"] ?? null
  const seasonalCurrentMonth =
    seasonal15y?.months.find((m) => m.month === seasonal15y.currentMonth) ?? null
  const fxHedgeData =
    selectedAsset.symbol === "DXY" || selectedAsset.group === "FX"
      ? (workbenchQuery.data?.diagnostics2025?.fxHedgeRebalancing ?? null)
      : null

  return (
    <div className="space-y-4">
      <Card className="space-y-2.5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setGroupFilter("ALL")}
              className={cn(
                "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                groupFilter === "ALL"
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                  : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
              )}
            >
              {isId ? "Semua (14)" : "All (14)"}
            </button>
            {ASSET_GROUPS_ORDER.map((g) => (
              <button
                key={g.group}
                type="button"
                onClick={() => setGroupFilter(g.group)}
                className={cn(
                  "font-mono-num h-7 cursor-pointer rounded-[4px] border px-2 text-[11px]",
                  groupFilter === g.group
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)]"
                )}
              >
                {isId ? g.labelId : g.labelEn}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
              {selectedAsset.name} · EOD {selectedAsset.price_eod?.as_of ?? "—"}
            </span>
            <PreEventExposureBadge symbol={selectedAsset.symbol} nextEvent={nextHighImpact} />
            <Button
              variant={watchlist.includes(selectedAsset.symbol) ? "phi" : "outline"}
              size="xs"
              onClick={() => toggleWatchlistSymbol(selectedAsset.symbol)}
              className="gap-1"
            >
              <Star
                size={11}
                weight={watchlist.includes(selectedAsset.symbol) ? "fill" : "regular"}
              />
              <span>{watchlist.includes(selectedAsset.symbol) ? "Watched" : "Watch"}</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visiblePickerAssets.map((a) => {
            const active = a.symbol === selectedAsset.symbol
            return (
              <button
                key={a.symbol}
                type="button"
                onClick={() => setActiveSymbol(a.symbol)}
                className={cn(
                  "font-mono-num inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-xs transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                <span>{a.symbol}</span>
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    a.verdict === "TAILWIND"
                      ? "bg-[var(--semantic-profit)]"
                      : a.verdict === "HEADWIND"
                        ? "bg-[var(--semantic-loss)]"
                        : "bg-[var(--semantic-warn)]"
                  )}
                />
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
            <span>{isId ? "Istilah kunci:" : "Key terms:"}</span>
            <MicroGlossaryTerm term="TIPS" />
            <MicroGlossaryTerm term="OAS" />
            <MicroGlossaryTerm term="COT" />
            <MicroGlossaryTerm term="Shapley R²" />
          </div>
          <CrmBridgeActions
            asset={selectedAsset}
            liveScore={recomputed.score}
            liveVerdict={recomputed.verdict}
            regimeScore={macroBackdrop?.regime_score ?? null}
            quadrant={macroBackdrop?.quadrant ?? null}
            keyLevelsHint={keyLevelsHint}
          />
        </div>
      </Card>

      <CrmReverseSyncPill status={crmSyncStatus} />

      <PresetControlBar
        collapseInBeginner
        isComputing={isComputing}
        isError={isComputeError}
        onRetry={() => void refetchCompute()}
      />

      <DailyAssetStoryCard
        assets={assets}
        focusSymbol={selectedAsset.symbol}
        materialChanges={impactQuery.data?.morningDigest?.material_changes ?? []}
        compact
      />

      <RichMetricChart
        key={priceSeriesId}
        title={`${selectedAsset.symbol} · ${selectedAsset.name}`}
        subtitle={
          selectedAsset.price_eod
            ? `EOD Close ${formatPrice(selectedAsset.price_eod.close)} · 1D ${formatSigned(selectedAsset.price_eod.chg_1d_pct, 2)}% · 5D ${formatSigned(selectedAsset.price_eod.chg_5d_pct, 2)}% · 20D ${formatSigned(selectedAsset.price_eod.chg_20d_pct, 2)}% · 52W Pos ${selectedAsset.price_eod.range_52w_pos_pct.toFixed(0)}%`
            : undefined
        }
        seriesId={priceSeriesId}
        decimals={
          selectedAsset.price_eod && Math.abs(selectedAsset.price_eod.close) < 20
            ? 4
            : 2
        }
        points={pricePoints}
        defaultRange="1Y"
        overlayOptions={overlayOptions}
        foundationCards={foundationCards}
        enableTechnicalLevels
        referenceLevels={cmeReferenceLevels}
        headerBadge={{
          label: `${recomputed.verdict} (${formatSigned(recomputed.score, 0)})`,
          variant: verdictVariant(recomputed.verdict)
        }}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        height={320}
      />

      <VolSizingCard asset={selectedAsset} pricePoints={pricePoints} />

      {seasonalAsset && seasonal15y && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--accent-phi)]/30 bg-secondary/25 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              <CalendarBlank size={13} />
              <span>{isId ? "Konteks Musiman (15Y)" : "Seasonal Context (15Y)"}</span>
            </div>
            <div className="font-mono-num flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span className="text-[var(--ink-secondary)]">
                {seasonalCurrentMonth?.label ?? "M"}{" "}
                <strong className="text-foreground">
                  {seasonalCurrentMonth?.winRatePct !== null &&
                  seasonalCurrentMonth?.winRatePct !== undefined
                    ? `${formatNumber(seasonalCurrentMonth.winRatePct, 0)}% Win`
                    : "—"}
                </strong>
                {seasonalCurrentMonth?.medianPct !== null &&
                  seasonalCurrentMonth?.medianPct !== undefined && (
                    <span
                      className="ml-1 font-semibold"
                      style={{
                        color:
                          seasonalCurrentMonth.medianPct >= 0
                            ? "var(--semantic-profit)"
                            : "var(--semantic-loss)"
                      }}
                    >
                      ({formatSigned(seasonalCurrentMonth.medianPct, 2)}%)
                    </span>
                  )}
              </span>
              <span className="text-[var(--ink-secondary)]">
                YTD{" "}
                <strong
                  style={{
                    color:
                      (seasonal15y.ytdCurrentPct ?? 0) >= 0
                        ? "var(--semantic-profit)"
                        : "var(--semantic-loss)"
                  }}
                >
                  {seasonal15y.ytdCurrentPct !== null
                    ? `${formatSigned(seasonal15y.ytdCurrentPct, 2)}%`
                    : "—"}
                </strong>{" "}
                vs 15Y Med{" "}
                <strong className="text-foreground">
                  {seasonal15y.seasonalYtdMedianPct !== null
                    ? `${formatSigned(seasonal15y.seasonalYtdMedianPct, 2)}%`
                    : "—"}
                </strong>
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              setActiveSymbol(selectedAsset.symbol)
              setPage("quant_seasonality")
            }}
            className="gap-1 text-[11px]"
          >
            <span>{isId ? `Buka Musiman ${selectedAsset.symbol}` : `Open ${selectedAsset.symbol} Seasonality`}</span>
            <ArrowRight size={11} />
          </Button>
        </Card>
      )}

      {fxHedgeData && (
        <Card
          className={cn(
            "space-y-2 p-3.5 text-xs",
            fxHedgeData.state === "HEDGE_REBALANCING"
              ? "border-[var(--semantic-loss)]/45 bg-[var(--semantic-loss-soft)]/20"
              : fxHedgeData.state === "RATE_DRIVEN"
                ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/15"
                : "border-border bg-secondary/25"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
              <Scales size={14} className="text-[var(--accent-phi)]" />
              <span>
                {isId
                  ? "Diagnostik BIS-105 · Rebalancing Rasio Lindung Nilai FX"
                  : "BIS-105 Diagnostic · FX Hedge-Ratio Rebalancing"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={
                  fxHedgeData.state === "HEDGE_REBALANCING"
                    ? "loss"
                    : fxHedgeData.state === "RATE_DRIVEN"
                      ? "profit"
                      : "secondary"
                }
              >
                {fxHedgeData.state}
              </Badge>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setPage("quant_matrix")}
                className="gap-1 text-[11px] text-[var(--accent-phi)]"
              >
                <span>{isId ? "Lihat Grafik 60H" : "Inspect 60D Chart"}</span>
                <ArrowRight size={11} />
              </Button>
            </div>
          </div>
          <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
            {isId ? fxHedgeData.summaryId : fxHedgeData.summaryEn}
          </p>
          <div className="font-mono-num grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">DXY 20D / 60D</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.dxyRet20dPct !== null ? `${formatSigned(fxHedgeData.dxyRet20dPct, 2)}%` : "—"}{" "}
                /{" "}
                {fxHedgeData.dxyRet60dPct !== null ? `${formatSigned(fxHedgeData.dxyRet60dPct, 2)}%` : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">US−G3 2Y Spread</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.spread2yBp !== null ? `${formatNumber(fxHedgeData.spread2yBp, 0)}bp` : "—"} (
                {fxHedgeData.spread2yChg20dBp !== null
                  ? `${formatSigned(fxHedgeData.spread2yChg20dBp, 0)}bp`
                  : "—"}
                )
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">CBOE VIX</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.vixLevel !== null ? formatNumber(fxHedgeData.vixLevel, 1) : "—"}
              </div>
            </div>
            <div className="rounded-[4px] border border-border bg-card/85 px-2.5 py-1.5">
              <div className="text-[10px] text-[var(--ink-muted)]">EUR/USD XCCY</div>
              <div className="font-semibold text-foreground">
                {fxHedgeData.xccyEurUsdBp !== null ? `${formatSigned(fxHedgeData.xccyEurUsdBp, 1)}bp` : "—"}
              </div>
            </div>
          </div>
        </Card>
      )}

      <LiveVerdictBanner
        label={
          isId
            ? `Kesimpulan Live · ${selectedAsset.symbol} (Skor ${formatSigned(recomputed.score, 0)} · ▲${recomputed.tailwindCount} / ▼${recomputed.headwindCount})`
            : `Live Verdict · ${selectedAsset.symbol} (Score ${formatSigned(recomputed.score, 0)} · ▲${recomputed.tailwindCount} / ▼${recomputed.headwindCount})`
        }
        input={{
          metricId: "ASSET_IMPACT",
          label: selectedAsset.symbol,
          lang: locale,
          value: recomputed.score,
          unit: "score",
          asOf: selectedAsset.price_eod?.as_of ?? null,
          freq: "D",
          delta: selectedAsset.price_eod?.chg_20d_pct ?? null,
          deltaWindowLabel: `${calcParams.deltaLookbackDays}${isId ? "h" : "d"}`,
          state: recomputed.verdict,
          extra: {
            symbol: selectedAsset.symbol,
            verdict: recomputed.verdict,
            tailwindCount: recomputed.tailwindCount,
            headwindCount: recomputed.headwindCount,
            topDriver: posDrivers[0]?.label ?? negDrivers[0]?.label ?? null
          },
          simulationMeta:
            modified || recomputed.riskGateOverridden
              ? {
                  isCustom: modified,
                  presetLabel: WATCH_PRESETS[calcParams.presetId].shortLabel,
                  baselineValue: `${formatSigned(recomputed.baselineScore, 0)} (${recomputed.baselineVerdict})`,
                  riskGateOverridden: recomputed.riskGateOverridden
                }
              : null
        }}
      />

      {recomputed.riskGateOverridden && (
        <div className="flex items-center gap-2 rounded-[6px] border border-[var(--semantic-warn)]/50 bg-[var(--semantic-warn-soft)] px-3.5 py-2.5 text-xs text-[var(--semantic-warn)]">
          <ShieldWarning size={16} className="shrink-0" />
          <span>
            {isId
              ? `Simulasi menonaktifkan gerbang risiko PIT (${recomputed.overriddenGates.join(", ")}). Baseline PIT tetap mempertahankan proteksi risiko.`
              : `Simulation disabled PIT risk gates (${recomputed.overriddenGates.join(", ")}). Canonical PIT baseline retains risk protection.`}
          </span>
        </div>
      )}

      {(selectedAsset.crypto_risk_context || selectedAsset.metals_regime_context) && (
        <div className="grid grid-cols-1 gap-3">
          {selectedAsset.crypto_risk_context && (
            <Card className="space-y-2 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
                  {selectedAsset.crypto_risk_context.veto_active ? (
                    <ShieldWarning size={15} className="text-[var(--semantic-loss)]" />
                  ) : (
                    <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
                  )}
                  <span>
                    {isId
                      ? "Gerbang Risiko PIT Kripto (RQ-03 · Target Vol 40%)"
                      : "Crypto PIT Risk Gate (RQ-03 · 40% Target Vol)"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      selectedAsset.crypto_risk_context.veto_active
                        ? "loss"
                        : selectedAsset.crypto_risk_context.posture === "LONG_VOL_SCALED"
                          ? "profit"
                          : "warn"
                    }
                  >
                    {selectedAsset.crypto_risk_context.posture}
                  </Badge>
                  <button
                    type="button"
                    onClick={() =>
                      openGlossary(WATCH_GLOSSARY.crypto_risk_gate ? "crypto_risk_gate" : "pillar_f")
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Crypto PIT Risk Gate (RQ-03)"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isId
                  ? selectedAsset.crypto_risk_context.summary_id
                  : selectedAsset.crypto_risk_context.summary_en}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">20D Vol</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.realized_vol_20d_pct !== null
                      ? `${selectedAsset.crypto_risk_context.realized_vol_20d_pct.toFixed(1)}%`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">TV 40% Scale</div>
                  <div className="font-mono-num font-semibold text-[var(--accent-phi)]">
                    {selectedAsset.crypto_risk_context.veto_active
                      ? "0.00× (VETO)"
                      : selectedAsset.crypto_risk_context.vol_scale !== null
                        ? `${selectedAsset.crypto_risk_context.vol_scale.toFixed(2)}×`
                        : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">Pillar F</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.pillar_f_z !== null
                      ? `${formatSigned(selectedAsset.crypto_risk_context.pillar_f_z, 2)} · ${selectedAsset.crypto_risk_context.pillar_f_veto ? "VETO" : "CLEAR"}`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
                  <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">G3 Δ13W</div>
                  <div className="font-mono-num font-semibold">
                    {selectedAsset.crypto_risk_context.g3_delta_13w_b !== null
                      ? `${formatSigned(selectedAsset.crypto_risk_context.g3_delta_13w_b, 0)}B`
                      : "—"}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {selectedAsset.metals_regime_context && (
            <Card className="space-y-2 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold uppercase">
                  <ShieldCheck size={15} className="text-[var(--accent-phi)]" />
                  <span>
                    {isId
                      ? "Overlay Rezim Defensif Logam (RQ-02)"
                      : "Metals Defensive Regime Overlay (RQ-02)"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      selectedAsset.metals_regime_context.defensive_long_overlay_active
                        ? "phi"
                        : "secondary"
                    }
                  >
                    {selectedAsset.metals_regime_context.defensive_long_overlay_active
                      ? isId
                        ? "OVERLAY AKTIF"
                        : "OVERLAY ACTIVE"
                      : "BASELINE"}
                  </Badge>
                  <Badge variant="outline">{selectedAsset.metals_regime_context.quadrant}</Badge>
                  <button
                    type="button"
                    onClick={() =>
                      openGlossary(
                        WATCH_GLOSSARY.metals_defensive_overlay
                          ? "metals_defensive_overlay"
                          : "dalio_quadrant"
                      )
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Metals Defensive Regime Overlay (RQ-02)"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>
              <p className="text-[var(--ink-secondary)]">
                {isId
                  ? selectedAsset.metals_regime_context.summary_id
                  : selectedAsset.metals_regime_context.summary_en}
              </p>
            </Card>
          )}
        </div>
      )}

      {(shapleyView || selectedAsset.fast_daily_bias) && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {shapleyView && (
            <Card className="space-y-2.5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num text-[11px] font-semibold uppercase">
                  Exact <MicroGlossaryTerm term="Shapley R²" /> ({shapleyView.windowDays}D · HL {shapleyView.halfLifeDays}D)
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="phi">R² {shapleyView.totalR2Pct.toFixed(1)}%</Badge>
                  {shapleyView.source === "SIMULATED" && (
                    <Badge variant="warn">{isId ? "Simulasi" : "Simulated"}</Badge>
                  )}
                  <button
                    type="button"
                    onClick={() => openGlossary("active_drivers_shapley")}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Shapley"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {shapleyView.factors.map((fac) => (
                  <div
                    key={fac.id}
                    className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/35 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">{fac.label}</span>
                      <Badge
                        variant={
                          fac.rank === "ACTIVE_DOMINANT"
                            ? "phi"
                            : fac.rank === "SECONDARY"
                              ? "secondary"
                              : "outline"
                        }
                        className="text-[9px]"
                      >
                        {fac.rank === "ACTIVE_DOMINANT" ? "DOMINANT" : fac.rank}
                      </Badge>
                    </div>
                    <div className="font-mono-num shrink-0 text-[11px]">
                      <strong className="text-foreground">{fac.shapleyR2Pct.toFixed(1)}%</strong>
                      <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">
                        β {formatSigned(fac.ewmaBeta, 2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {selectedAsset.fast_daily_bias && (
            <Card className="space-y-2.5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-num text-[11px] font-semibold uppercase">
                  {isId ? "Fast Daily Bias (1–5H)" : "Fast Daily Bias (1–5D)"}
                </div>
                <div className="flex items-center gap-1">
                  <Badge
                    variant={
                      selectedAsset.fast_daily_bias.verdict === "BULLISH_1_5D"
                        ? "profit"
                        : selectedAsset.fast_daily_bias.verdict === "BEARISH_1_5D"
                          ? "loss"
                          : "warn"
                    }
                  >
                    {selectedAsset.fast_daily_bias.verdict} (
                    {formatSigned(selectedAsset.fast_daily_bias.score, 0)})
                  </Badge>
                  <button
                    type="button"
                    onClick={() => openGlossary("fast_daily_bias")}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--accent-phi)]"
                    aria-label="Glossary Fast Daily Bias"
                  >
                    <BookOpen size={12} />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {selectedAsset.fast_daily_bias.drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="flex items-start justify-between gap-2 rounded-[4px] border border-border bg-secondary/35 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{drv.label}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {isId ? drv.note_id : drv.note_en}
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 text-right text-[11px]">
                      <div className="font-semibold text-foreground">{drv.value}</div>
                      <Badge
                        variant={drv.impact > 0 ? "profit" : drv.impact < 0 ? "loss" : "outline"}
                        className="mt-0.5 text-[9px]"
                      >
                        {drv.impact > 0 ? "+1" : drv.impact < 0 ? "−1" : "0"} · w{drv.weight}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <CollapsibleDeepDive
        key={`drivers-${selectedAsset.symbol}-${uiMode}`}
        title={
          uiMode === "quant"
            ? isId
              ? `Rincian Driver Makro & Flow (${recomputed.drivers.length} Faktor · Toggle Simulasi)`
              : `Macro & Flow Driver Breakdown (${recomputed.drivers.length} Factors · Simulation Toggles)`
            : isId
              ? `Rincian Driver Makro & Flow (${recomputed.drivers.length} Faktor)`
              : `Macro & Flow Driver Breakdown (${recomputed.drivers.length} Factors)`
        }
        badge={`▲${posDrivers.length} · ▼${negDrivers.length}`}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        isId={isId}
        defaultOpen={uiMode === "quant"}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-profit)] uppercase">
                <TrendUp size={14} />
                <span>{isId ? "Tailwinds (Positif)" : "Tailwinds (Positive)"} ({posDrivers.length})</span>
              </div>
              {posDrivers.map((d) => {
                const targetPage = resolveDriverPage(d.linkWorkspace, d.linkSeries, d.domain)
                const sliderMax = Math.max(30, d.baseWeight * 2)
                return (
                  <div
                    key={d.id}
                    className="space-y-1.5 rounded-[5px] border border-[var(--semantic-profit)]/25 bg-[var(--semantic-profit-soft)]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{d.label}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="profit">{d.domain}</Badge>
                        {uiMode === "quant" && (
                          <Switch
                            checked={!d.disabled}
                            onCheckedChange={() => toggleDriverDisabled(d.id)}
                            aria-label={`Toggle ${d.label}`}
                          />
                        )}
                      </div>
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--semantic-profit)]">{d.reading}</div>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      {isId ? d.reasonId : d.reasonEn}
                    </p>
                    {uiMode === "quant" && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                          w: {d.effectiveWeight}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={sliderMax}
                          step={1}
                          disabled={d.disabled}
                          value={d.effectiveWeight}
                          onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                          aria-label={`${d.label} weight`}
                          className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {d.linkSeries && (
                        <Button variant="outline" size="xs" onClick={() => openSeriesProvenance(d.linkSeries!)}>
                          <GitBranch size={11} aria-hidden="true" />
                          {isId ? "Audit Data" : "Data Audit"}
                        </Button>
                      )}
                      {targetPage && (
                        <Button variant="ghost" size="xs" onClick={() => setPage(targetPage)}>
                          {isId ? findNavItem(targetPage).labelId : findNavItem(targetPage).labelEn}
                          <ArrowRight size={11} />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="space-y-2">
              <div className="font-mono-num flex items-center gap-1.5 text-[11px] font-semibold text-[var(--semantic-loss)] uppercase">
                <TrendDown size={14} />
                <span>{isId ? "Headwinds (Negatif)" : "Headwinds (Negative)"} ({negDrivers.length})</span>
              </div>
              {negDrivers.map((d) => {
                const targetPage = resolveDriverPage(d.linkWorkspace, d.linkSeries, d.domain)
                const sliderMax = Math.max(30, d.baseWeight * 2)
                return (
                  <div
                    key={d.id}
                    className="space-y-1.5 rounded-[5px] border border-[var(--semantic-loss)]/25 bg-[var(--semantic-loss-soft)]/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{d.label}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="loss">{d.domain}</Badge>
                        {uiMode === "quant" && (
                          <Switch
                            checked={!d.disabled}
                            onCheckedChange={() => toggleDriverDisabled(d.id)}
                            aria-label={`Toggle ${d.label}`}
                          />
                        )}
                      </div>
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--semantic-loss)]">{d.reading}</div>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      {isId ? d.reasonId : d.reasonEn}
                    </p>
                    {uiMode === "quant" && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                          w: {d.effectiveWeight}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={sliderMax}
                          step={1}
                          disabled={d.disabled}
                          value={d.effectiveWeight}
                          onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                          aria-label={`${d.label} weight`}
                          className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {d.linkSeries && (
                        <Button variant="outline" size="xs" onClick={() => openSeriesProvenance(d.linkSeries!)}>
                          <GitBranch size={11} aria-hidden="true" />
                          {isId ? "Audit Data" : "Data Audit"}
                        </Button>
                      )}
                      {targetPage && (
                        <Button variant="ghost" size="xs" onClick={() => setPage(targetPage)}>
                          {isId ? findNavItem(targetPage).labelId : findNavItem(targetPage).labelEn}
                          <ArrowRight size={11} />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {neutralOrOffDrivers.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num flex items-center gap-1 text-[10px] text-[var(--ink-muted)] uppercase">
                <Minus size={12} />
                <span>{isId ? "Netral / Dinonaktifkan" : "Neutral / Disabled"} ({neutralOrOffDrivers.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {neutralOrOffDrivers.map((d) => {
                  const sliderMax = Math.max(30, d.baseWeight * 2)
                  return (
                    <div
                      key={d.id}
                      className={cn(
                        "space-y-1.5 rounded-[4px] border border-border bg-secondary/40 px-2.5 py-2 text-xs",
                        d.disabled && "opacity-60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">{d.label}</div>
                          <div className="font-mono-num truncate text-[10px] text-[var(--ink-muted)]">
                            {d.reading}
                          </div>
                        </div>
                        {uiMode === "quant" && (
                          <Switch
                            checked={!d.disabled}
                            onCheckedChange={() => toggleDriverDisabled(d.id)}
                            aria-label={`Toggle ${d.label}`}
                          />
                        )}
                      </div>
                      {uiMode === "quant" && (
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num w-14 shrink-0 text-[10px] text-[var(--ink-muted)]">
                            w: {d.effectiveWeight}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={sliderMax}
                            step={1}
                            disabled={d.disabled}
                            value={d.effectiveWeight}
                            onChange={(e) => setDriverWeight(d.id, Number(e.target.value), d.baseWeight)}
                            aria-label={`${d.label} weight`}
                            className="h-1.5 w-full accent-[var(--accent-phi)] disabled:opacity-40"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </CollapsibleDeepDive>
    </div>
  )
}
