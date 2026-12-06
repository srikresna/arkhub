import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { isModifiedFromDefault, WATCH_PRESETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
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
  OverviewKpiHeader,
  OverviewRiskVetoesBanner,
  type HeroKpiItem
} from "./overview/OverviewKpiHeader"
import {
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

export function OverviewWorkspace() {
  const {
    locale,
    calcParams,
    setPage,
    openAssetDeepDive,
    openCatalogSeries,
    watchlist,
    toggleWatchlistSymbol
  } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)
  const [watchlistOnly, setWatchlistOnly] = useState(false)

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
  })

  const catalogQuery = useQuery({
    queryKey: ["watch", "catalog"],
    queryFn: watchApi.catalog,
    staleTime: 10 * 60_000
  })

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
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

  const heroKpis = useMemo<HeroKpiItem[]>(() => {
    const bundles = macroQuery.data?.seriesBundles
    const liqPayload = (macroQuery.data?.liquidity ?? null) as {
      readonly history?: readonly {
        readonly ts?: string
        readonly net_liquidity_b?: number | null
        readonly net_liquidity?: number | null
      }[]
      readonly latest?: { readonly ts?: string; readonly net_liquidity_b?: number | null } | null
      readonly net_liquidity_b?: number | null
    } | null
    const rawLiqHistory = (liqPayload?.history ?? [])
      .map((h) => {
        const val =
          typeof h.net_liquidity_b === "number" && Number.isFinite(h.net_liquidity_b)
            ? h.net_liquidity_b
            : typeof h.net_liquidity === "number" && Number.isFinite(h.net_liquidity)
              ? h.net_liquidity
              : null
        return h.ts && val !== null ? ([h.ts, val] as const) : null
      })
      .filter((pt): pt is readonly [string, number] => pt !== null)
    const walclFallback = (bundles?.["FRED:WALCL"]?.points ?? [])
      .filter((p) => Number.isFinite(p[1]))
      .map(([ts, v]) => [ts, v >= 1e5 ? v / 1000 : v] as const)
    const liqHistory = rawLiqHistory.length > 0 ? rawLiqHistory : walclFallback
    const latestLiqB =
      liqHistory.length > 0
        ? liqHistory[liqHistory.length - 1][1]
        : typeof liqPayload?.latest?.net_liquidity_b === "number" && Number.isFinite(liqPayload.latest.net_liquidity_b)
          ? liqPayload.latest.net_liquidity_b
          : typeof liqPayload?.net_liquidity_b === "number" && Number.isFinite(liqPayload.net_liquidity_b)
            ? liqPayload.net_liquidity_b
            : null
    const normalizedLiqT =
      latestLiqB !== null
        ? Math.abs(latestLiqB) >= 1e5
          ? latestLiqB / 1e6
          : latestLiqB / 1000
        : null

    const buildDelta = (pts: readonly (readonly [string, number])[]) => {
      if (pts.length < 2) return null
      const last = pts[pts.length - 1][1]
      const idx = Math.max(0, pts.length - 1 - Math.min(20, pts.length - 1))
      const diff = last - pts[idx][1]
      return Number.isFinite(diff) ? diff : null
    }

    const dfii10 = (bundles?.["FRED:DFII10"]?.points ?? []).filter((p) => Number.isFinite(p[1]))
    const dxyPrimary = (bundles?.["FRED:DTWEXBGS"]?.points ?? []).filter((p) => Number.isFinite(p[1]))
    const dxyFallback = (bundles?.["PRICE:DXY"]?.points ?? []).filter((p) => Number.isFinite(p[1]))
    const usingDxySpotFallback = dxyPrimary.length === 0 && dxyFallback.length > 0
    const dxy = dxyPrimary.length > 0 ? dxyPrimary : dxyFallback
    const dxySeriesId = usingDxySpotFallback ? "PRICE:DXY" : "FRED:DTWEXBGS"
    const hyOas = (bundles?.["FRED:BAMLH0A0HYM2"]?.points ?? []).filter((p) => Number.isFinite(p[1]))
    const liqDeltaRaw = buildDelta(liqHistory)
    const liqDeltaB =
      liqDeltaRaw !== null
        ? Math.abs(latestLiqB ?? 0) >= 1e5
          ? liqDeltaRaw / 1000
          : liqDeltaRaw
        : null

    return [
      {
        id: "FRED:DFII10",
        label: "10Y Real Yield (TIPS)",
        value:
          dfii10.length > 0
            ? `${formatNumber(dfii10[dfii10.length - 1][1], 2)}%`
            : typeof impactQuery.data?.impact?.macro_backdrop?.real_yield_10y === "number"
              ? `${formatNumber(impactQuery.data.impact.macro_backdrop.real_yield_10y, 2)}%`
              : "—",
        delta: buildDelta(dfii10),
        deltaText:
          buildDelta(dfii10) !== null ? `${formatSigned(buildDelta(dfii10)! * 100, 0)} bp (20D)` : null,
        asOf: dfii10.length > 0 ? dfii10[dfii10.length - 1][0] : null,
        points: dfii10,
        targetPage: "macro_curve" as PageId,
        seriesId: "FRED:DFII10",
        tooltipId:
          "Bunga riil obligasi AS 10Y setelah dikurangi inflasi. Jika naik, biaya uang mahal dan menekan emas serta saham teknologi.",
        tooltipEn:
          "10Y US real yield after inflation. Rising TIPS tightens financial conditions and pressures gold & growth stocks."
      },
      {
        id: dxySeriesId,
        label: usingDxySpotFallback ? "US Dollar Index (DXY)" : "Broad USD Index",
        value:
          dxy.length > 0
            ? formatNumber(dxy[dxy.length - 1][1], 2)
            : typeof impactQuery.data?.impact?.macro_backdrop?.broad_usd === "number"
              ? formatNumber(impactQuery.data.impact.macro_backdrop.broad_usd, 2)
              : "—",
        delta: buildDelta(dxy),
        deltaText: buildDelta(dxy) !== null ? `${formatSigned(buildDelta(dxy), 2)} (20D)` : null,
        asOf: dxy.length > 0 ? dxy[dxy.length - 1][0] : null,
        points: dxy,
        targetPage: "risk_vol" as PageId,
        seriesId: dxySeriesId,
        tooltipId:
          "Kekuatan dolar AS terhadap mata uang mitra dagang utama. Dolar menguat cenderung menekan komoditas & kripto.",
        tooltipEn:
          "Trade-weighted US dollar strength. A stronger dollar generally tightens global liquidity and weighs on commodities & crypto."
      },
      {
        id: "NET_LIQUIDITY",
        label: "Fed Net Liquidity",
        value: normalizedLiqT !== null ? `$${normalizedLiqT.toFixed(2)}T` : "—",
        delta: liqDeltaB,
        deltaText: liqDeltaB !== null ? `${formatSigned(liqDeltaB, 0)}B (20D)` : null,
        asOf:
          liqHistory.length > 0
            ? liqHistory[liqHistory.length - 1][0]
            : (liqPayload?.latest?.ts ?? null),
        points: liqHistory,
        targetPage: "liq_global" as PageId,
        seriesId: "FRED:WALCL",
        tooltipId:
          "Uang bersih The Fed yang beredar (WALCL − TGA − ON RRP). Naik berarti bahan bakar likuiditas untuk aset risiko bertambah.",
        tooltipEn:
          "Net dollar liquidity circulating from the Fed (WALCL − TGA − ON RRP). Rising liquidity supports risk assets."
      },
      {
        id: "FRED:BAMLH0A0HYM2",
        label: "US High-Yield OAS",
        value:
          hyOas.length > 0
            ? `${formatNumber(hyOas[hyOas.length - 1][1], 2)}%`
            : typeof impactQuery.data?.impact?.macro_backdrop?.hy_oas === "number"
              ? `${formatNumber(impactQuery.data.impact.macro_backdrop.hy_oas, 2)}%`
              : "—",
        delta: buildDelta(hyOas),
        deltaText:
          buildDelta(hyOas) !== null ? `${formatSigned(buildDelta(hyOas)! * 100, 0)} bp (20D)` : null,
        asOf: hyOas.length > 0 ? hyOas[hyOas.length - 1][0] : null,
        points: hyOas,
        targetPage: "risk_credit" as PageId,
        seriesId: "FRED:BAMLH0A0HYM2",
        tooltipId:
          "Selisih bunga obligasi korporasi berisiko tinggi vs US Treasury. Melebar cepat (>5%) menandakan stres kredit dan risk-off.",
        tooltipEn:
          "Extra yield demanded for high-yield corporate debt over US Treasuries. Rapid widening (>5%) signals credit stress and risk-off."
      }
    ]
  }, [macroQuery.data?.seriesBundles, macroQuery.data?.liquidity, impactQuery.data?.impact])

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

  const counts = useMemo(() => {
    let tailwind = 0
    let mixed = 0
    let headwind = 0
    for (const item of visibleAssets) {
      if (item.live.verdict === "TAILWIND") tailwind += 1
      else if (item.live.verdict === "HEADWIND") headwind += 1
      else mixed += 1
    }
    return { tailwind, mixed, headwind }
  }, [visibleAssets])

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

  const catalogCountLabel = catalogQuery.data?.totalSeries
    ? `${catalogQuery.data.totalSeries}`
    : "900+"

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
      <PresetControlBar
        collapseInBeginner
        isComputing={isComputing}
        isError={isComputeError}
        onRetry={() => void refetchCompute()}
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
        activePlans={activePlans}
        openTrades={openTrades}
        nextHighImpact={nextHighImpact}
        onOpenAssetDeepDive={openAssetDeepDive}
      />

      <OverviewKpiHeader
        isId={isId}
        isLoading={isLoading}
        hasLayer1b={hasLayer1b}
        jkRegime={jkRegime}
        liqStatus={liqStatus}
        sofrIorbBp={sofrIorbBp}
        cashDrainFlag={cashDrainFlag}
        digestAsOfWib={digest?.as_of_wib ?? null}
        heroKpis={heroKpis}
        onNavigatePage={setPage}
        onOpenCatalogSeries={openCatalogSeries}
      />

      <OverviewInstStressStrip
        isId={isId}
        deepBundles={macroQuery.data?.deepBundles}
        onNavigatePage={setPage}
      />

      <LiveVerdictBanner
        label={
          isId
            ? `Kesimpulan Makro Live · Rezim ${activeRegimeScore !== null ? formatSigned(activeRegimeScore, 2) : "—"} · ${activeQuadrant ?? "—"}`
            : `Live Macro Verdict · Regime ${activeRegimeScore !== null ? formatSigned(activeRegimeScore, 2) : "—"} · ${activeQuadrant ?? "—"}`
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
                    ? `${formatSigned(canonicalRegime.regime.value, 2)} (${canonicalRegime.regime.state ?? "PIT"})`
                    : liveMacro
                      ? `${formatSigned(liveMacro.ghostBaseline.regimeScore, 2)} (${liveMacro.ghostBaseline.regimeLabel})`
                      : null
              }
            : null
        }}
      />

      <OverviewBeginnerFlow
        assets={impactQuery.data?.impact?.assets ?? []}
        materialChanges={changes}
        cashDrainFlag={cashDrainFlag}
        seriesBundles={macroQuery.data?.seriesBundles}
        liveOverrideMap={liveOverrideMap}
        activeQuadrant={activeQuadrant}
        activeRegimeScore={activeRegimeScore}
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
        visibleAssets={visibleAssets}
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
        changes={changes}
        todayEvents={todayEvents}
        upcomingAuctions={upcomingAuctions}
        auctionsTotalB={auctionsTotalB}
        onNavigatePage={setPage}
        onOpenAssetDeepDive={openAssetDeepDive}
      />
    </div>
  )
}
