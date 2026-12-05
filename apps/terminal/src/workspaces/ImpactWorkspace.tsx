import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { isModifiedFromDefault, WATCH_PRESETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi } from "@/lib/api"
import { formatNumber, formatPrice, formatSigned } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { isDeltaFavorable } from "@/lib/seriesPolarity"
import { PresetControlBar } from "@/components/PresetControlBar"
import {
  RichMetricChart,
  type ChartReferenceLevel,
  type OverlaySeriesOption,
  type RawFoundationCardItem
} from "@/components/RichMetricChart"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { DailyAssetStoryCard } from "@/components/DailyAssetStoryCard"
import {
  CrmReverseSyncPill,
  evaluateCrmSyncForAsset,
  useCrmSync
} from "@/components/CrmBridgeActions"
import { VolSizingCard } from "@/components/VolSizingCard"
import { getNextHighImpactEvent } from "@/components/SwingChecklistAndCountdown"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ASSET_MACRO_OVERLAY_IDS,
  SYMBOL_TO_CME_OPT_CODE,
  canonicalAssetToRecomputed,
  humanizeImpactToken,
  verdictVariant,
  type ShapleyViewData
} from "./impact/impactHelpers"
import { ImpactAssetList } from "./impact/ImpactAssetList"
import { ImpactOverlayCards, ImpactSeasonalAndFxCards } from "./impact/ImpactOverlayCards"
import { ImpactDriversSection } from "./impact/ImpactDriversSection"
import { ImpactI095ContextStrip } from "./impact/ImpactI095ContextStrip"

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

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro,
    staleTime: 60_000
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

  const shapleyView = useMemo<ShapleyViewData | null>(() => {
    if (isCustomShapleyWindow && serverShapley) {
      return {
        source: "SIMULATED",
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
        source: "PIT",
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
        source: "SIMULATED",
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
    () => (groupFilter === "ALL" ? assets : assets.filter((a) => a.group === groupFilter)),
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
  const disclosures =
    impactQuery.data?.impact?.disclosures ?? impactQuery.data?.regime?.disclosures ?? null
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
      <ImpactAssetList
        isId={isId}
        groupFilter={groupFilter}
        onGroupFilterChange={setGroupFilter}
        visiblePickerAssets={visiblePickerAssets}
        selectedAsset={selectedAsset}
        recomputed={recomputed}
        macroBackdrop={macroBackdrop}
        keyLevelsHint={keyLevelsHint}
        nextHighImpact={nextHighImpact}
        watchlist={watchlist}
        onSelectSymbol={setActiveSymbol}
        onToggleWatchlist={toggleWatchlistSymbol}
      />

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
        decimals={selectedAsset.price_eod && Math.abs(selectedAsset.price_eod.close) < 20 ? 4 : 2}
        points={pricePoints}
        defaultRange="1Y"
        overlayOptions={overlayOptions}
        foundationCards={foundationCards}
        enableTechnicalLevels
        referenceLevels={cmeReferenceLevels}
        headerBadge={{
          label: `${humanizeImpactToken(recomputed.verdict)} (${formatSigned(recomputed.score, 0)})`,
          variant: verdictVariant(recomputed.verdict)
        }}
        wikiHref={buildWikiUrl("/models/impact-matrix/", locale)}
        height={320}
      />

      <VolSizingCard asset={selectedAsset} pricePoints={pricePoints} />

      <ImpactI095ContextStrip
        symbol={selectedAsset.symbol}
        group={selectedAsset.group}
        isId={isId}
        deepBundles={macroQuery.data?.deepBundles}
        onNavigatePage={setPage}
        onOpenSeriesProvenance={openSeriesProvenance}
      />

      <ImpactSeasonalAndFxCards
        isId={isId}
        symbol={selectedAsset.symbol}
        seasonalAsset={seasonalAsset}
        seasonal15y={seasonal15y}
        seasonalCurrentMonth={seasonalCurrentMonth}
        fxHedgeData={fxHedgeData}
        onOpenSeasonality={(sym) => {
          setActiveSymbol(sym)
          setPage("quant_seasonality")
        }}
        onNavigatePage={setPage}
      />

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

      <ImpactOverlayCards
        isId={isId}
        selectedAsset={selectedAsset}
        recomputed={recomputed}
        shapleyView={shapleyView}
        openGlossary={openGlossary}
      />

      <ImpactDriversSection
        symbol={selectedAsset.symbol}
        asset={selectedAsset}
        locale={locale}
        isId={isId}
        uiMode={uiMode}
        drivers={recomputed.drivers}
        posDrivers={posDrivers}
        negDrivers={negDrivers}
        neutralOrOffDrivers={neutralOrOffDrivers}
        disclosures={disclosures}
        onToggleDisabled={toggleDriverDisabled}
        onSetWeight={setDriverWeight}
        onOpenSeriesProvenance={openSeriesProvenance}
        onNavigatePage={setPage}
      />
    </div>
  )
}
