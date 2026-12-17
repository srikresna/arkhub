import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { isModifiedFromDefault, WATCH_PRESETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { isTerminalPreviewMode, watchApi, watchI101Api, type AssetImpactItem } from "@/lib/api"
import { formatSigned, humanizeStatusToken } from "@/lib/format"
import { PresetControlBar } from "@/components/PresetControlBar"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { useCrmSync } from "@/components/CrmBridgeActions"
import {
  getNextHighImpactEvent,
  SwingChecklistAndCountdown
} from "@/components/SwingChecklistAndCountdown"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type {
  DailyLiquidityPulseData,
  DailyPolicyPulseData
} from "./macro/MacroDailyPulsePanel"
import {
  buildOverviewHeroKpis,
  OverviewKpiHeader,
  OverviewRiskVetoesBanner,
  type HeroKpiItem
} from "./overview/OverviewKpiHeader"
import {
  isAssetDisplayOnlyPendingRq09,
  OverviewAssetMap,
  OverviewPinnedWatchlist,
  type OverviewRecomputedAsset
} from "./overview/OverviewAssetMap"
import {
  OverviewBeginnerFlow,
  OverviewDailyDigestSection
} from "./overview/OverviewBeginnerFlow"
import { OverviewInstStressStrip } from "./overview/OverviewInstStressStrip"
import { DailyActionSheetCard } from "./overview/DailyActionSheetCard"
import { DailyDesk, useOverviewHorizonMode } from "./overview/daily/DailyDesk"
import { normalizeDecisionSheetResponse } from "./overview/dailyActionSheetHelpers"

export function OverviewWorkspace() {
  const {
    locale,
    uiMode,
    calcParams,
    setPage,
    openAssetDeepDive,
    openCatalogSeries,
    openSeriesProvenance,
    watchlist,
    toggleWatchlistSymbol
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const [watchlistOnly, setWatchlistOnly] = useState(false)
  const [horizonMode, setHorizonMode] = useOverviewHorizonMode()

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

  const sheetQuery = useQuery({
    queryKey: ["watch", "i101", "decision-sheet"],
    queryFn: () => watchI101Api.decisionSheet(),
    staleTime: 60_000,
    retry: false
  })

  const corrQuery = useQuery({
    queryKey: ["watch", "quant", "correlation"],
    queryFn: watchApi.quantCorrelation,
    enabled: !isTerminalPreviewMode(),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const gexCtaQuery = useQuery({
    queryKey: ["watch", "i101", "gex-cta"],
    queryFn: ({ signal }) => watchI101Api.gexCta(signal),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const waveCQuery = useQuery({
    queryKey: ["watch", "quant", "wave-c"],
    queryFn: ({ signal }) => watchApi.quantWaveC(signal),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
    retry: false
  })

  const {
    data: computeData,
    isComputing,
    isError: isComputeError,
    refetch: refetchCompute
  } = useWatchCompute()
  const liveMacro = computeData?.macro ?? null

  const canonicalRegime = (macroQuery.data?.regime ?? impactQuery.data?.regime ?? null) as {
    readonly regime?: {
      readonly value?: number
      readonly state?: string
      readonly ts?: string
      readonly delta_60d?: number | null
      readonly delta_20d?: number | null
      readonly delta_5d?: number | null
      readonly prior_value?: number | null
    }
    readonly quadrant?: { readonly current?: string }
  } | null

  const activeRegimeScore =
    modified && liveMacro
      ? liveMacro.regimeScore
      : (canonicalRegime?.regime?.value ?? liveMacro?.regimeScore ?? null)
  const activeRegimeState =
    modified && liveMacro
      ? liveMacro.regimeLabel
      : (canonicalRegime?.regime?.state ?? liveMacro?.regimeLabel ?? null)
  const activeQuadrant =
    modified && liveMacro
      ? liveMacro.quadrant
      : (canonicalRegime?.quadrant?.current ??
        impactQuery.data?.impact?.macro_backdrop?.quadrant ??
        liveMacro?.quadrant ??
        null)

  const regimeDeltaInfo = useMemo(() => {
    const unit = isId ? "h" : "d"
    if (modified && liveMacro && activeRegimeScore !== null) {
      const base =
        typeof canonicalRegime?.regime?.value === "number"
          ? canonicalRegime.regime.value
          : liveMacro.ghostBaseline.regimeScore
      return {
        delta: Number((activeRegimeScore - base).toFixed(2)),
        windowLabel: "vs Baseline"
      }
    }
    const lookback = calcParams.deltaLookbackDays
    if (lookback === 5 && typeof canonicalRegime?.regime?.delta_5d === "number") {
      return {
        delta: Number(canonicalRegime.regime.delta_5d.toFixed(2)),
        windowLabel: `5${unit}`
      }
    }
    if (lookback === 60 && typeof canonicalRegime?.regime?.delta_60d === "number") {
      return {
        delta: Number(canonicalRegime.regime.delta_60d.toFixed(2)),
        windowLabel: `60${unit}`
      }
    }
    if (typeof canonicalRegime?.regime?.delta_20d === "number") {
      return {
        delta: Number(canonicalRegime.regime.delta_20d.toFixed(2)),
        windowLabel: `20${unit}`
      }
    }
    if (typeof canonicalRegime?.regime?.delta_5d === "number") {
      return {
        delta: Number(canonicalRegime.regime.delta_5d.toFixed(2)),
        windowLabel: `5${unit}`
      }
    }
    if (
      typeof canonicalRegime?.regime?.value === "number" &&
      typeof canonicalRegime?.regime?.prior_value === "number"
    ) {
      return {
        delta: Number((canonicalRegime.regime.value - canonicalRegime.regime.prior_value).toFixed(2)),
        windowLabel: isId ? "vs Sebelumnya" : "vs Prior"
      }
    }
    return { delta: null, windowLabel: `${lookback}${unit}` }
  }, [modified, liveMacro, activeRegimeScore, canonicalRegime, calcParams.deltaLookbackDays, isId])

  const heroKpis = useMemo<HeroKpiItem[]>(
    () =>
      buildOverviewHeroKpis({
        seriesBundles: macroQuery.data?.seriesBundles,
        liquidity: macroQuery.data?.liquidity,
        macroBackdrop: impactQuery.data?.impact?.macro_backdrop
      }),
    [macroQuery.data?.seriesBundles, macroQuery.data?.liquidity, impactQuery.data?.impact?.macro_backdrop]
  )

  const recomputedAssets = useMemo<OverviewRecomputedAsset[]>(() => {
    const rawAssets = impactQuery.data?.impact?.assets ?? []
    const bySymbol = new Map((computeData?.assets ?? []).map((item) => [item.symbol, item]))
    return rawAssets.map((asset) => {
      const serverItem = modified ? bySymbol.get(asset.symbol) : undefined
      return {
        canonical: asset,
        live: serverItem ?? {
          symbol: asset.symbol,
          score: asset.score,
          verdict: asset.verdict,
          baselineScore: asset.score,
          riskGateOverridden: false
        }
      }
    })
  }, [impactQuery.data?.impact?.assets, computeData?.assets, modified])

  const watchlistSet = useMemo(() => new Set(watchlist), [watchlist])
  const visibleAssets = useMemo(
    () =>
      watchlistOnly
        ? recomputedAssets.filter((item) => watchlistSet.has(item.canonical.symbol))
        : recomputedAssets,
    [recomputedAssets, watchlistOnly, watchlistSet]
  )

  const { counts, pitCounts, displayOnlyCounts } = useMemo(() => {
    const all = { tailwind: 0, mixed: 0, headwind: 0 }
    const pit = { total: 0, tailwind: 0, mixed: 0, headwind: 0 }
    const disp = { total: 0, tailwind: 0, mixed: 0, headwind: 0 }
    for (const item of visibleAssets) {
      const bucket = isAssetDisplayOnlyPendingRq09(item.canonical) ? disp : pit
      bucket.total += 1
      if (item.live.verdict === "TAILWIND") {
        all.tailwind += 1
        bucket.tailwind += 1
      } else if (item.live.verdict === "HEADWIND") {
        all.headwind += 1
        bucket.headwind += 1
      } else {
        all.mixed += 1
        bucket.mixed += 1
      }
    }
    return { counts: all, pitCounts: pit, displayOnlyCounts: disp }
  }, [visibleAssets])

  const vetoedSymbols = useMemo(() => {
    const out = new Set<string>()
    for (const a of impactQuery.data?.impact?.assets ?? []) {
      if (a.crypto_risk_context?.veto_active || a.fx_risk_context?.carry_veto_active) {
        out.add(a.symbol.toUpperCase())
      }
    }
    if (sheetQuery.data) {
      const norm = normalizeDecisionSheetResponse(sheetQuery.data)
      for (const row of norm.items) {
        if (row.vetoActive || row.maxRiskScalar <= 0 || row.bucket === "FLAT_VETOED") {
          out.add(row.symbol.toUpperCase())
        }
      }
    }
    return out
  }, [impactQuery.data?.impact?.assets, sheetQuery.data])

  const digest = impactQuery.data?.morningDigest ?? macroQuery.data?.morningDigest ?? null
  const changes = digest?.material_changes ?? []
  const todayEvents = digest?.today_events_wib?.events ?? []
  const upcomingAuctions = digest?.today_events_wib?.upcoming_auctions ?? []
  const auctionsTotalB =
    digest?.today_events_wib?.upcoming_auctions_total_b ??
    digest?.summary?.upcoming_auctions_total_b ??
    null

  const { activePlans, openTrades } = useCrmSync()
  const nextHighImpact = useMemo(() => getNextHighImpactEvent(todayEvents), [todayEvents])

  const liveOverrideMap = useMemo(() => {
    const map = new Map<
      string,
      { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }
    >()
    for (const item of recomputedAssets) {
      map.set(item.canonical.symbol, { score: item.live.score, verdict: item.live.verdict })
    }
    return map
  }, [recomputedAssets])

  const pinnedWatchlistItems = useMemo(
    () =>
      watchlist
        .map((sym) => recomputedAssets.find((item) => item.canonical.symbol === sym))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [watchlist, recomputedAssets]
  )

  const activeVetoes = useMemo(() => {
    const rawAssets = impactQuery.data?.impact?.assets ?? []
    const cryptoVetoAssets = rawAssets
      .filter((a) => a.crypto_risk_context?.veto_active)
      .map((a) => a.symbol)
    const ebpGuardAssets = rawAssets
      .filter(
        (a) =>
          a.metals_regime_context?.ebp_stress_active ||
          a.metals_regime_context?.defensive_long_overlay_active
      )
      .map((a) => a.symbol)
    return { cryptoVetoAssets, ebpGuardAssets }
  }, [impactQuery.data?.impact?.assets])

  const deepPulse = (macroQuery.data?.deepBundles ?? null) as {
    readonly daily_policy_pulse?: DailyPolicyPulseData | null
    readonly daily_liquidity_pulse?: DailyLiquidityPulseData | null
  } | null
  const dailyPolicy = deepPulse?.daily_policy_pulse ?? null
  const dailyLiquidity = deepPulse?.daily_liquidity_pulse ?? null
  const jkRegime = dailyPolicy?.jk_shock?.regime ?? digest?.summary?.jk_regime ?? null
  const liqStatus = dailyLiquidity?.status ?? digest?.summary?.daily_liquidity_status ?? null
  const cashDrainFlag = Boolean(dailyLiquidity?.cash_drain?.flag)
  const sofrIorbBp = dailyLiquidity?.thermometer?.sofr_iorb_bp ?? null
  const hasLayer1b = Boolean(
    jkRegime ||
      liqStatus ||
      cashDrainFlag ||
      sofrIorbBp !== null ||
      (workbenchQuery.data?.liquidityCycle?.index !== null &&
        workbenchQuery.data?.liquidityCycle?.index !== undefined)
  )

  const catalogCountLabel = macroQuery.data?.seriesMeta?.length
    ? `${macroQuery.data.seriesMeta.length}`
    : "1,300+"
  const displayQuadrant = activeQuadrant ? humanizeStatusToken(activeQuadrant) : "—"
  const displayBaselineState = canonicalRegime?.regime?.state
    ? humanizeStatusToken(canonicalRegime.regime.state)
    : "PIT"

  const pillarExtremes = useMemo(() => {
    const pillarsObj = liveMacro?.pillars
    if (!pillarsObj) return { strongest: null as string | null, weakest: null as string | null }
    const entries = Object.values(pillarsObj).filter(
      (p): p is typeof p & { readonly z: number } => typeof p?.z === "number" && Number.isFinite(p.z)
    )
    if (entries.length < 2) return { strongest: null, weakest: null }
    const sorted = [...entries].sort((a, b) => b.z - a.z)
    return {
      strongest: `${sorted[0].label} (${formatSigned(sorted[0].z, 2)})`,
      weakest: `${sorted[sorted.length - 1].label} (${formatSigned(sorted[sorted.length - 1].z, 2)})`
    }
  }, [liveMacro?.pillars])

  const riskGateSummary = useMemo(() => {
    const parts: string[] = []
    if (activeVetoes.cryptoVetoAssets.length > 0) {
      parts.push(
        isId
          ? `Veto Kripto aktif (${activeVetoes.cryptoVetoAssets.join(", ")})`
          : `Crypto Veto active (${activeVetoes.cryptoVetoAssets.join(", ")})`
      )
    }
    if (activeVetoes.ebpGuardAssets.length > 0) {
      parts.push(
        isId
          ? `Overlay Logam aktif (${activeVetoes.ebpGuardAssets.join(", ")})`
          : `Metals Overlay active (${activeVetoes.ebpGuardAssets.join(", ")})`
      )
    }
    if (cashDrainFlag) {
      parts.push(isId ? "Peringatan Cash-Drain aktif" : "Cash-Drain alert active")
    }
    return parts.length > 0 ? `${parts.join(" · ")}.` : null
  }, [activeVetoes, cashDrainFlag, isId])

  const isLoading = impactQuery.isPending && macroQuery.isPending
  const isError = impactQuery.isError && macroQuery.isError

  if (isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat ringkasan makro & 39 aset" : "Failed to load macro & 39-asset overview"}
          </div>
          <div className="text-[var(--ink-secondary)]">
            {isId
              ? "Periksa koneksi API terminal lalu coba muat ulang."
              : "Check terminal API connectivity and retry."}
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void impactQuery.refetch()
            void macroQuery.refetch()
          }}
        >
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-card p-0.5">
          <Button
            size="xs"
            variant={horizonMode === "swing" ? "default" : "ghost"}
            onClick={() => setHorizonMode("swing")}
            className="text-[11px]"
          >
            {isId ? "Mode Swing (5-20H)" : "Swing Mode (5-20D)"}
          </Button>
          <Button
            size="xs"
            variant={horizonMode === "daily" ? "default" : "ghost"}
            onClick={() => setHorizonMode("daily")}
            className="text-[11px]"
          >
            {isId ? "Mode Daily / Intraday (30s)" : "Daily / Intraday Mode (30s)"}
          </Button>
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {horizonMode === "daily"
            ? isId
              ? "Daily Desk · intraday + konteks EOD"
              : "Daily Desk · intraday + EOD context"
            : isId
              ? "Model 20H Terkalibrasi · 14 Aset Inti"
              : "Calibrated 20D Model · 14 Core Assets"}
        </span>
      </div>

      {horizonMode === "daily" ? (
        <DailyDesk />
      ) : (
        <>
          <PresetControlBar
            collapseInBeginner
            isComputing={isComputing}
            isError={isComputeError}
            onRetry={() => void refetchCompute()}
          />

      <LiveVerdictBanner
        label={
          isId
            ? `Kesimpulan Makro Live · Rezim ${activeRegimeScore !== null ? formatSigned(activeRegimeScore, 2) : "—"} · ${displayQuadrant}`
            : `Live Macro Verdict · Regime ${activeRegimeScore !== null ? formatSigned(activeRegimeScore, 2) : "—"} · ${displayQuadrant}`
        }
        input={{
          metricId: "MACRO_REGIME",
          lang: locale,
          value: activeRegimeScore,
          unit: "score",
          asOf: canonicalRegime?.regime?.ts ?? null,
          freq: "D",
          delta: regimeDeltaInfo.delta,
          deltaWindowLabel: regimeDeltaInfo.windowLabel,
          state: activeRegimeState,
          extra: {
            quadrant: activeQuadrant,
            regimeLabel: activeRegimeState,
            strongestPillar: pillarExtremes.strongest,
            weakestPillar: pillarExtremes.weakest,
            riskGateStatus: riskGateSummary
          },
          simulationMeta: modified
            ? {
                isCustom: true,
                presetLabel: WATCH_PRESETS[calcParams.presetId].shortLabel,
                baselineValue:
                  typeof canonicalRegime?.regime?.value === "number"
                    ? `${formatSigned(canonicalRegime.regime.value, 2)} (${displayBaselineState})`
                    : liveMacro
                      ? `${formatSigned(liveMacro.ghostBaseline.regimeScore, 2)} (${humanizeStatusToken(liveMacro.ghostBaseline.regimeLabel)})`
                      : null
              }
            : null
        }}
      />

      <OverviewRiskVetoesBanner
        isId={isId}
        cashDrainFlag={cashDrainFlag}
        cryptoVetoAssets={activeVetoes.cryptoVetoAssets}
        ebpGuardAssets={activeVetoes.ebpGuardAssets}
      />

      <DailyActionSheetCard
        isId={isId}
        impactAssets={impactQuery.data?.impact?.assets ?? []}
        activeRegimeScore={activeRegimeScore}
        activeQuadrant={activeQuadrant}
        onOpenAssetDeepDive={openAssetDeepDive}
      />

      <SwingChecklistAndCountdown events={todayEvents} />

      <OverviewPinnedWatchlist
        isId={isId}
        pinnedWatchlistItems={pinnedWatchlistItems}
        vetoedSymbols={vetoedSymbols}
        activePlans={activePlans}
        openTrades={openTrades}
        nextHighImpact={nextHighImpact}
        onOpenAssetDeepDive={openAssetDeepDive}
      />

      <OverviewKpiHeader
        isId={isId}
        isLoading={isLoading}
        hasLayer1b={uiMode !== "beginner" && hasLayer1b}
        jkRegime={jkRegime}
        liqStatus={liqStatus}
        sofrIorbBp={sofrIorbBp}
        cashDrainFlag={cashDrainFlag}
        digestAsOfWib={digest?.as_of_wib ?? null}
        heroKpis={heroKpis}
        onNavigatePage={setPage}
        onOpenCatalogSeries={openCatalogSeries}
        onOpenSeriesProvenance={openSeriesProvenance}
      />

      {uiMode !== "beginner" && (
        <OverviewInstStressStrip
          isId={isId}
          deepBundles={macroQuery.data?.deepBundles}
          onNavigatePage={setPage}
          onOpenSeriesProvenance={openSeriesProvenance}
        />
      )}

      <OverviewBeginnerFlow
        assets={impactQuery.data?.impact?.assets ?? []}
        materialChanges={changes}
        cashDrainFlag={cashDrainFlag}
        seriesBundles={macroQuery.data?.seriesBundles}
        liveOverrideMap={liveOverrideMap}
        activeQuadrant={activeQuadrant}
        activeRegimeScore={activeRegimeScore}
        macroData={macroQuery.data ?? null}
        impactData={impactQuery.data ?? null}
        workbenchData={workbenchQuery.data ?? null}
        correlationsData={corrQuery.data ?? null}
        gexCtaData={gexCtaQuery.data ?? null}
        decisionSheetData={sheetQuery.data ?? null}
        waveCData={waveCQuery.data ?? null}
        onNavigatePage={setPage}
      />

      <OverviewAssetMap
        isId={isId}
        modified={modified}
        watchlistOnly={watchlistOnly}
        onToggleWatchlistOnly={() => setWatchlistOnly((prev) => !prev)}
        watchlistCount={watchlist.length}
        watchlistSet={watchlistSet}
        catalogCountLabel={catalogCountLabel}
        counts={counts}
        pitCounts={pitCounts}
        displayOnlyCounts={displayOnlyCounts}
        visibleAssets={visibleAssets}
        vetoedSymbols={vetoedSymbols}
        activePlans={activePlans}
        openTrades={openTrades}
        nextHighImpact={nextHighImpact}
        onOpenAssetDeepDive={openAssetDeepDive}
        onToggleWatchlistSymbol={toggleWatchlistSymbol}
        onNavigatePage={setPage}
      />

          <OverviewDailyDigestSection
            locale={locale}
            isId={isId}
            digest={digest}
            vetoedSymbols={vetoedSymbols}
            changes={changes}
            todayEvents={todayEvents}
            upcomingAuctions={upcomingAuctions}
            auctionsTotalB={auctionsTotalB}
            onNavigatePage={setPage}
            onOpenAssetDeepDive={openAssetDeepDive}
          />
        </>
      )}
    </div>
  )
}
