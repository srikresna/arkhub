import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  CalendarBlank,
  Clock,
  CurrencyDollar,
  Database,
  Info,
  Lightning,
  Pulse,
  ShieldWarning,
  Star,
  TrendDown,
  TrendUp
} from "@phosphor-icons/react"
import { isModifiedFromDefault, WATCH_PRESETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { useWatchCompute } from "@/hooks/useWatchCompute"
import { watchApi, type AssetImpactItem } from "@/lib/api"
import { formatNumber, formatPrice, formatSigned } from "@/lib/format"
import { ASSET_GROUPS_ORDER, buildWikiUrl, type PageId } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { PresetControlBar } from "@/components/PresetControlBar"
import { LiveVerdictBanner } from "@/components/LiveVerdictBanner"
import { DailyAssetStoryCard } from "@/components/DailyAssetStoryCard"
import { MacroDominoMap } from "@/components/MacroDominoMap"
import { RegimeTimelineRibbon } from "@/components/RegimeTimelineRibbon"
import { HorizonAlignmentMatrix } from "@/components/HorizonAlignmentMatrix"
import { GliCyclePhasePill } from "@/components/LiquidityCycleGauge"
import {
  CrmReverseSyncPill,
  evaluateCrmSyncForAsset,
  useCrmSync
} from "@/components/CrmBridgeActions"
import {
  getNextHighImpactEvent,
  PreEventExposureBadge,
  SwingChecklistAndCountdown
} from "@/components/SwingChecklistAndCountdown"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type {
  DailyLiquidityPulseData,
  DailyPolicyPulseData
} from "./macro/MacroDailyPulsePanel"

function MiniSparkline({
  points,
  color = "var(--accent-phi)"
}: {
  readonly points: readonly (readonly [string, number])[]
  readonly color?: string
}) {
  const path = useMemo(() => {
    const clean = points.filter((p) => Number.isFinite(p[1])).slice(-45)
    if (clean.length < 2) return null
    const vals = clean.map((p) => p[1])
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const span = max - min || 1
    return clean
      .map((p, i) => {
        const x = (i / (clean.length - 1)) * 100
        const y = 10 + (1 - (p[1] - min) / span) * 80
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(" ")
  }, [points])

  if (!path) return <div className="h-9" />
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-9 w-full overflow-visible">
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

function verdictVariant(verdict: AssetImpactItem["verdict"]): "profit" | "loss" | "warn" {
  if (verdict === "TAILWIND") return "profit"
  if (verdict === "HEADWIND") return "loss"
  return "warn"
}

function jkVariant(regime: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const upper = (regime ?? "").toUpperCase()
  if (upper === "DOVISH_EASING" || upper === "GROWTH_UP") return "profit"
  if (upper === "MONETARY_HAWKISH" || upper === "INFLATION_SUPPLY") return "loss"
  if (upper === "RISK_OFF_FLIGHT") return "warn"
  return "secondary"
}

function plumbingVariant(status: string | null | undefined): "profit" | "loss" | "warn" | "secondary" {
  const upper = (status ?? "").toUpperCase()
  if (upper === "ACUTE_SCARCITY") return "loss"
  if (upper === "TIGHTENING") return "warn"
  if (upper === "WATCH") return "secondary"
  return "profit"
}

function formatEventNumber(val: number | null | undefined): string {
  if (typeof val !== "number" || !Number.isFinite(val)) return "—"
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, "")
}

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

  const regimeDelta = useMemo(() => {
    if (modified && liveMacro && activeRegimeScore !== null) {
      const base =
        typeof canonicalRegime?.regime?.value === "number"
          ? canonicalRegime.regime.value
          : liveMacro.ghostBaseline.regimeScore
      return Number((activeRegimeScore - base).toFixed(2))
    }
    if (typeof canonicalRegime?.regime?.delta_20d === "number") {
      return Number(canonicalRegime.regime.delta_20d.toFixed(2))
    }
    if (typeof canonicalRegime?.regime?.delta_5d === "number") {
      return Number(canonicalRegime.regime.delta_5d.toFixed(2))
    }
    if (
      typeof canonicalRegime?.regime?.value === "number" &&
      typeof canonicalRegime?.regime?.prior_value === "number"
    ) {
      return Number((canonicalRegime.regime.value - canonicalRegime.regime.prior_value).toFixed(2))
    }
    return null
  }, [modified, liveMacro, activeRegimeScore, canonicalRegime])

  const heroKpis = useMemo(() => {
    const bundles = macroQuery.data?.seriesBundles
    const liqHistory = (
      (macroQuery.data?.liquidity as {
        readonly history?: readonly { readonly ts: string; readonly net_liquidity_b: number }[]
      } | null)?.history ?? []
    ).map((h) => [h.ts, h.net_liquidity_b] as const)

    const buildDelta = (pts: readonly (readonly [string, number])[]) => {
      if (pts.length < 2) return null
      const last = pts[pts.length - 1][1]
      const idx = Math.max(0, pts.length - 1 - Math.min(20, pts.length - 1))
      return last - pts[idx][1]
    }

    const dfii10 = bundles?.["FRED:DFII10"]?.points ?? []
    const dxy = bundles?.["FRED:DTWEXBGS"]?.points ?? []
    const hyOas = bundles?.["FRED:BAMLH0A0HYM2"]?.points ?? []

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
        tooltipId: "Bunga riil obligasi AS 10Y setelah dikurangi inflasi. Jika naik, biaya uang mahal dan menekan emas serta saham teknologi.",
        tooltipEn: "10Y US real yield after inflation. Rising TIPS tightens financial conditions and pressures gold & growth stocks."
      },
      {
        id: "FRED:DTWEXBGS",
        label: "Broad USD Index",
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
        seriesId: "FRED:DTWEXBGS",
        tooltipId: "Kekuatan dolar AS terhadap mata uang mitra dagang utama. Dolar menguat cenderung menekan komoditas & kripto.",
        tooltipEn: "Trade-weighted US dollar strength. A stronger dollar generally tightens global liquidity and weighs on commodities & crypto."
      },
      {
        id: "NET_LIQUIDITY",
        label: "Fed Net Liquidity",
        value:
          liqHistory.length > 0
            ? `$${(liqHistory[liqHistory.length - 1][1] / 1000).toFixed(2)}T`
            : "—",
        delta: buildDelta(liqHistory),
        deltaText:
          buildDelta(liqHistory) !== null
            ? `${formatSigned(buildDelta(liqHistory), 0)}B`
            : null,
        asOf: liqHistory.length > 0 ? liqHistory[liqHistory.length - 1][0] : null,
        points: liqHistory,
        targetPage: "liq_global" as PageId,
        seriesId: "FRED:WALCL",
        tooltipId: "Uang bersih The Fed yang beredar (WALCL − TGA − ON RRP). Naik berarti bahan bakar likuiditas untuk aset risiko bertambah.",
        tooltipEn: "Net dollar liquidity circulating from the Fed (WALCL − TGA − ON RRP). Rising liquidity supports risk assets."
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
        tooltipId: "Selisih bunga obligasi korporasi berisiko tinggi vs US Treasury. Melebar cepat (>5%) menandakan stres kredit dan risk-off.",
        tooltipEn: "Extra yield demanded for high-yield corporate debt over US Treasuries. Rapid widening (>5%) signals credit stress and risk-off."
      }
    ]
  }, [macroQuery.data?.seriesBundles, macroQuery.data?.liquidity, impactQuery.data?.impact])

  const recomputedAssets = useMemo(() => {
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
    const map = new Map<string, { readonly score: number; readonly verdict: AssetImpactItem["verdict"] }>()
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
      .filter((a) => a.metals_regime_context?.ebp_stress_active || a.metals_regime_context?.defensive_long_overlay_active)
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
      workbenchQuery.data?.liquidityCycle?.index !== null &&
        workbenchQuery.data?.liquidityCycle?.index !== undefined
  )

  const catalogCountLabel = catalogQuery.data?.totalSeries
    ? `${catalogQuery.data.totalSeries}`
    : "268+"

  const isLoading = impactQuery.isPending && macroQuery.isPending
  const isError = impactQuery.isError && macroQuery.isError

  if (isError) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/25 p-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[var(--semantic-loss)]">
            {isId ? "Gagal memuat ringkasan makro & 14 aset" : "Failed to load macro & 14-asset overview"}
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

      {(cashDrainFlag || activeVetoes.cryptoVetoAssets.length > 0 || activeVetoes.ebpGuardAssets.length > 0) && (
        <Card className="space-y-2 border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)]/30 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldWarning size={15} weight="fill" className="shrink-0 text-[var(--semantic-loss)]" />
            <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--semantic-loss)] uppercase">
              {isId ? "Peringatan Gerbang Risiko Aktif (Risk Vetoes)" : "Active Risk Vetoes & Tail Guards"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {activeVetoes.cryptoVetoAssets.length > 0 && (
              <div className="rounded-[4px] border border-[var(--semantic-loss)]/45 bg-card/85 px-2.5 py-1 text-foreground">
                <strong className="text-[var(--semantic-loss)]">
                  {isId ? "Proteksi Risiko Kripto:" : "Crypto Risk Guardrail:"}
                </strong>{" "}
                {isId
                  ? `Posisi long ${activeVetoes.cryptoVetoAssets.join(", ")} dibatasi 0.00× karena stres kredit/likuiditas.`
                  : `Long sizing on ${activeVetoes.cryptoVetoAssets.join(", ")} capped at 0.00× due to credit/liquidity stress.`}
              </div>
            )}
            {activeVetoes.ebpGuardAssets.length > 0 && (
              <div className="rounded-[4px] border border-[var(--semantic-warn)]/45 bg-card/85 px-2.5 py-1 text-foreground">
                <strong className="text-[var(--semantic-warn)]">
                  {isId ? "Overlay Defensif Logam (EBP):" : "Metals Defensive Overlay (EBP):"}
                </strong>{" "}
                {isId
                  ? `Overlay defensif aktif untuk ${activeVetoes.ebpGuardAssets.join(", ")} — waspadai volatilitas ekor.`
                  : `Defensive overlay active for ${activeVetoes.ebpGuardAssets.join(", ")} — watch credit tail risk.`}
              </div>
            )}
            {cashDrainFlag && (
              <div className="rounded-[4px] border border-[var(--semantic-loss)]/45 bg-card/85 px-2.5 py-1 text-foreground">
                <strong className="text-[var(--semantic-loss)]">CASH-DRAIN:</strong>{" "}
                {isId
                  ? "Likuiditas dolar sedang tersedot di pasar uang — kurangi leverage dan jaga stop-loss ketat."
                  : "Dollar liquidity drain detected in funding markets — reduce leverage and tighten stops."}
              </div>
            )}
          </div>
        </Card>
      )}

      <SwingChecklistAndCountdown events={todayEvents} />

      {pinnedWatchlistItems.length > 0 && (
        <Card className="space-y-2.5 border-[var(--accent-phi)]/35 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Star size={14} weight="fill" className="text-[var(--accent-phi)]" />
              <h2 className="text-xs font-semibold text-foreground uppercase">
                {isId ? "Fokus Saya · Watchlist Pribadi" : "My Focus · Pinned Watchlist"}
              </h2>
              <Badge variant="phi">{pinnedWatchlistItems.length}</Badge>
            </div>
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Close · 1D / 5D / 20D · Skor 20D · 1–5D Fast · Risk Gate" : "Close · 1D / 5D / 20D · 20D Score · 1–5D Fast · Risk Gate"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pinnedWatchlistItems.map(({ canonical, live }) => {
              const eod = canonical.price_eod
              const fast = canonical.fast_daily_bias
              const hasCryptoVeto = Boolean(canonical.crypto_risk_context?.veto_active)
              const hasMetalsOverlay = Boolean(canonical.metals_regime_context?.defensive_long_overlay_active)
              const crmStatus = evaluateCrmSyncForAsset(
                canonical.symbol,
                live.verdict,
                hasCryptoVeto,
                activePlans,
                openTrades
              )
              return (
                <button
                  key={canonical.symbol}
                  type="button"
                  onClick={() => openAssetDeepDive(canonical.symbol)}
                  className="flex cursor-pointer flex-col gap-1.5 rounded-[5px] border border-border bg-secondary/35 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)] hover:bg-secondary/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-sm font-semibold text-foreground">
                        {canonical.symbol}
                      </span>
                      <Badge variant={verdictVariant(live.verdict)} className="text-[9px]">
                        20D {formatSigned(live.score, 0)}
                      </Badge>
                      {fast && (
                        <Badge
                          variant={
                            fast.verdict === "BULLISH_1_5D"
                              ? "profit"
                              : fast.verdict === "BEARISH_1_5D"
                                ? "loss"
                                : "secondary"
                          }
                          className="text-[9px]"
                        >
                          1–5D {formatSigned(fast.score, 0)}
                        </Badge>
                      )}
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-foreground">
                      {eod ? formatPrice(eod.close) : "—"}
                    </span>
                  </div>

                  <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-secondary)]">
                    <span>
                      1D{" "}
                      <strong
                        style={{
                          color:
                            (eod?.chg_1d_pct ?? 0) >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                        }}
                      >
                        {eod?.chg_1d_pct !== null && eod?.chg_1d_pct !== undefined
                          ? `${formatSigned(eod.chg_1d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span>
                      5D{" "}
                      <strong
                        style={{
                          color:
                            (eod?.chg_5d_pct ?? 0) >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                        }}
                      >
                        {eod?.chg_5d_pct !== null && eod?.chg_5d_pct !== undefined
                          ? `${formatSigned(eod.chg_5d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                    <span>
                      20D{" "}
                      <strong
                        style={{
                          color:
                            (eod?.chg_20d_pct ?? 0) >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                        }}
                      >
                        {eod?.chg_20d_pct !== null && eod?.chg_20d_pct !== undefined
                          ? `${formatSigned(eod.chg_20d_pct, 2)}%`
                          : "—"}
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {hasCryptoVeto && (
                      <Badge variant="loss" className="text-[9px]">
                        {isId ? "Proteksi Risiko Kripto" : "Crypto Risk Guardrail"}
                      </Badge>
                    )}
                    {hasMetalsOverlay && (
                      <Badge variant="phi" className="text-[9px]">
                        {isId ? "Overlay Defensif Logam" : "Metals Defensive Overlay"}
                      </Badge>
                    )}
                    {!hasCryptoVeto && !hasMetalsOverlay && (
                      <Badge variant="outline" className="text-[9px]">
                        GATE CLEAR
                      </Badge>
                    )}
                    <PreEventExposureBadge symbol={canonical.symbol} nextEvent={nextHighImpact} />
                    <CrmReverseSyncPill status={crmStatus} compact />
                  </div>
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {hasLayer1b && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/30 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              <Lightning size={13} />
              {isId ? "Lapis 1B Pulse" : "Layer 1B Pulse"}
            </span>
            <GliCyclePhasePill onOpenGlobalLiquidity={() => setPage("liq_global")} />
            {jkRegime && (
              <button
                type="button"
                onClick={() => setPage("macro_compass")}
                className="inline-flex cursor-pointer items-center gap-1"
              >
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">JK Shock</span>
                <Badge variant={jkVariant(jkRegime)}>{jkRegime}</Badge>
              </button>
            )}
            {liqStatus && (
              <button
                type="button"
                onClick={() => setPage("liq_plumbing")}
                className="inline-flex cursor-pointer items-center gap-1"
              >
                <CurrencyDollar size={12} className="text-[var(--ink-muted)]" />
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">Plumbing</span>
                <Badge variant={plumbingVariant(liqStatus)}>{liqStatus}</Badge>
              </button>
            )}
            {typeof sofrIorbBp === "number" && (
              <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                SOFR−IORB <strong className="text-foreground">{formatSigned(sofrIorbBp, 1)}bp</strong>
              </span>
            )}
            {cashDrainFlag && (
              <Badge variant="loss" className="gap-1">
                <ShieldWarning size={11} />
                CASH-DRAIN
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {digest?.as_of_wib && (
              <span className="font-mono-num inline-flex items-center gap-1 text-[10px] text-[var(--ink-muted)]">
                <Clock size={10} />
                {digest.as_of_wib}
              </span>
            )}
            <button
              type="button"
              onClick={() => setPage("liq_plumbing")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-0.5 text-[10px] text-[var(--accent-phi)] hover:underline"
            >
              <span>{isId ? "Plumbing & Repo" : "Plumbing & Repo"}</span>
              <ArrowRight size={10} />
            </button>
          </div>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : (
        <TooltipProvider>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {heroKpis.map((kpi) => (
              <Card
                key={kpi.id}
                className="group p-3.5 transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:border-[var(--accent-phi)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openCatalogSeries(kpi.seriesId)}
                      className="font-mono-num cursor-pointer truncate text-left text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase transition-colors hover:text-foreground"
                    >
                      {kpi.label}
                    </button>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={isId ? `Penjelasan ${kpi.label}` : `Explain ${kpi.label}`}
                          className="inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--accent-phi)]"
                        >
                          <Info size={11} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {isId ? kpi.tooltipId : kpi.tooltipEn}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPage(kpi.targetPage)}
                    className="font-mono-num inline-flex shrink-0 cursor-pointer items-center gap-0.5 text-[10px] text-[var(--accent-phi)] hover:underline"
                  >
                    <span>{isId ? "Detail" : "Open"}</span>
                    <ArrowRight size={10} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openCatalogSeries(kpi.seriesId)}
                  className="mt-1 block w-full cursor-pointer text-left"
                  aria-label={`${kpi.label} ${kpi.value}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono-num text-xl font-semibold text-foreground">
                      {kpi.value}
                    </span>
                    {kpi.deltaText && (
                      <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                        {kpi.deltaText}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <MiniSparkline points={kpi.points} />
                  </div>
                  <div className="font-mono-num mt-1 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                    <span>{kpi.seriesId}</span>
                    <span>{kpi.asOf ?? "—"}</span>
                  </div>
                </button>
              </Card>
            ))}
          </div>
        </TooltipProvider>
      )}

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
          delta: regimeDelta,
          deltaWindowLabel: `${calcParams.deltaLookbackDays}${isId ? "h" : "d"}`,
          state: activeRegimeState,
          extra: {
            quadrant: activeQuadrant,
            regimeLabel: activeRegimeState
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

      <DailyAssetStoryCard
        assets={impactQuery.data?.impact?.assets ?? []}
        materialChanges={changes}
        cashDrainFlag={cashDrainFlag}
      />

      <MacroDominoMap
        seriesBundles={macroQuery.data?.seriesBundles}
        assets={impactQuery.data?.impact?.assets ?? []}
      />

      <HorizonAlignmentMatrix
        assets={impactQuery.data?.impact?.assets ?? []}
        liveOverrides={liveOverrideMap}
        quadrant={activeQuadrant}
      />

      <RegimeTimelineRibbon
        activeQuadrant={activeQuadrant}
        activeRegimeScore={activeRegimeScore}
      />

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                {isId ? "Peta 14 Aset Utama" : "14-Asset Market Map"}
              </h2>
              <Badge variant="profit">▲ {counts.tailwind} Tailwind</Badge>
              <Badge variant="warn">● {counts.mixed} Mixed</Badge>
              <Badge variant="loss">▼ {counts.headwind} Headwind</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Klik aset mana pun untuk membuka grafik harga historis, overlay driver makro, dan dekomposisi Shapley R²."
                : "Click any instrument to inspect its full historical price chart, macro driver overlays, and Shapley R² attribution."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant={watchlistOnly ? "phi" : "outline"}
              size="xs"
              onClick={() => setWatchlistOnly((prev) => !prev)}
              className="gap-1"
            >
              <Star size={12} weight={watchlistOnly ? "fill" : "regular"} />
              <span>
                Watchlist ({watchlist.length})
              </span>
            </Button>
            <Button variant="outline" size="xs" onClick={() => setPage("catalog")} className="gap-1">
              <Database size={12} />
              <span>
                {isId ? `Jelajahi ${catalogCountLabel} Seri` : `Browse ${catalogCountLabel} Series`}
              </span>
            </Button>
            <Button variant="outline" size="xs" onClick={() => setPage("macro_compass")} className="gap-1">
              <span>{isId ? "Kompas 6-Pilar" : "6-Pillar Compass"}</span>
              <ArrowRight size={11} />
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {watchlistOnly && visibleAssets.length === 0 ? (
            <div className="rounded-[5px] border border-dashed border-border p-4 text-center text-xs text-[var(--ink-muted)]">
              {isId
                ? "Belum ada aset di Watchlist Anda. Klik ikon bintang pada kartu aset untuk menandai."
                : "No assets in your watchlist yet. Click the star icon on any asset card to pin it."}
            </div>
          ) : (
            ASSET_GROUPS_ORDER.map((groupDef) => {
              const items = visibleAssets.filter((a) => a.canonical.group === groupDef.group)
              if (items.length === 0) return null
              return (
                <div key={groupDef.group} className="space-y-1.5">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? groupDef.labelId : groupDef.labelEn}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.map(({ canonical, live }) => {
                      const eod = canonical.price_eod
                      const scoreChanged = modified && live.score !== live.baselineScore
                      const isWatched = watchlistSet.has(canonical.symbol)
                      const cardCrmSync = evaluateCrmSyncForAsset(
                        canonical.symbol,
                        live.verdict,
                        Boolean(canonical.crypto_risk_context?.veto_active),
                        activePlans,
                        openTrades
                      )
                      return (
                        <div
                          key={canonical.symbol}
                          className="ark-interactive-card group relative flex flex-col justify-between rounded-[6px] border border-border bg-secondary/35 p-3 hover:border-[var(--accent-phi)] hover:bg-secondary/60"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openAssetDeepDive(canonical.symbol)}
                              className="min-w-0 flex-1 cursor-pointer text-left"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-sm font-semibold text-foreground">
                                  {canonical.symbol}
                                </span>
                                {live.riskGateOverridden && (
                                  <ShieldWarning size={13} className="text-[var(--semantic-warn)]" />
                                )}
                              </div>
                              <div className="truncate text-[11px] text-[var(--ink-muted)]">
                                {canonical.name}
                              </div>
                              {(cardCrmSync.hasActive ||
                                Boolean(canonical.crypto_risk_context?.veto_active) ||
                                Boolean(nextHighImpact?.affectedSymbols.includes(canonical.symbol))) && (
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  {canonical.crypto_risk_context?.veto_active && (
                                    <Badge variant="loss" className="text-[9px]">
                                      {isId ? "Proteksi Risiko Kripto" : "Crypto Risk Guardrail"}
                                    </Badge>
                                  )}
                                  <PreEventExposureBadge
                                    symbol={canonical.symbol}
                                    nextEvent={nextHighImpact}
                                  />
                                  <CrmReverseSyncPill status={cardCrmSync} compact />
                                </div>
                              )}
                            </button>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleWatchlistSymbol(canonical.symbol)
                                }}
                                aria-label={
                                  isWatched
                                    ? isId
                                      ? `Hapus ${canonical.symbol} dari watchlist`
                                      : `Remove ${canonical.symbol} from watchlist`
                                    : isId
                                      ? `Tambah ${canonical.symbol} ke watchlist`
                                      : `Add ${canonical.symbol} to watchlist`
                                }
                                className={cn(
                                  "inline-flex size-6 cursor-pointer items-center justify-center rounded-[4px] transition-colors hover:bg-card",
                                  isWatched
                                    ? "text-[var(--accent-phi)]"
                                    : "text-[var(--ink-muted)] hover:text-foreground"
                                )}
                              >
                                <Star size={12} weight={isWatched ? "fill" : "regular"} />
                              </button>
                              <Badge variant={verdictVariant(live.verdict)}>{live.verdict}</Badge>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openAssetDeepDive(canonical.symbol)}
                            className="mt-2.5 flex w-full cursor-pointer items-baseline justify-between gap-2 text-left"
                          >
                            <div className="font-mono-num text-xs font-semibold text-foreground">
                              {eod ? formatPrice(eod.close) : "—"}
                              {eod && eod.chg_1d_pct !== null && (
                                <span
                                  className="ml-1.5 text-[10px]"
                                  style={{
                                    color:
                                      eod.chg_1d_pct >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                  }}
                                >
                                  {formatSigned(eod.chg_1d_pct, 2)}%
                                </span>
                              )}
                            </div>

                            <div className="font-mono-num text-right text-xs">
                              <span
                                className="font-semibold"
                                style={{
                                  color:
                                    live.verdict === "TAILWIND"
                                      ? "var(--semantic-profit)"
                                      : live.verdict === "HEADWIND"
                                        ? "var(--semantic-loss)"
                                        : "var(--semantic-warn)"
                                }}
                              >
                                {formatSigned(live.score, 0)}
                              </span>
                              {scoreChanged && (
                                <span className="ml-1 text-[10px] text-[var(--ink-muted)]">
                                  (PIT {formatSigned(live.baselineScore, 0)})
                                </span>
                              )}
                            </div>
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Pulse size={14} aria-hidden="true" className="text-[var(--accent-phi)]" />
              <h3 className="text-xs font-semibold text-foreground uppercase">
                {isId ? "Perubahan Material Hari Ini" : "Material Changes Today"}
              </h3>
              <Badge variant={(digest?.summary?.high_severity_count ?? 0) > 0 ? "loss" : "secondary"}>
                {changes.length}
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => setPage("events_news")}
              className="font-mono-num cursor-pointer text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Radar Berita →" : "News Radar →"}
            </button>
          </div>

          {digest && (isId ? digest.headline_id : digest.headline_en) && (
            <p className="mb-2.5 rounded-[5px] border border-border/70 bg-secondary/30 px-2.5 py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              {isId ? digest.headline_id : digest.headline_en}
            </p>
          )}

          {changes.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-border p-3 text-xs text-[var(--ink-muted)]">
              {isId
                ? "Tidak ada perubahan makro material yang melewati ambang batas sejak kemarin."
                : "No material macro changes exceeded thresholds since yesterday."}
            </div>
          ) : (
            <div className="space-y-2">
              {changes.slice(0, 5).map((ch, idx) => (
                <div
                  key={`${ch.id}-${idx}`}
                  className="rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Badge
                        variant={
                          ch.severity.toUpperCase() === "HIGH"
                            ? "loss"
                            : ch.severity.toUpperCase() === "MEDIUM"
                              ? "warn"
                              : "secondary"
                        }
                      >
                        {ch.severity}
                      </Badge>
                      <span className="truncate font-semibold text-foreground">
                        {isId ? ch.title_id : ch.title_en}
                      </span>
                    </div>
                    {ch.metric && (
                      <span className="font-mono-num shrink-0 text-[10px] font-semibold text-[var(--accent-phi)]">
                        {ch.metric}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[var(--ink-secondary)]">
                    {isId ? ch.detail_id : ch.detail_en}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CalendarBlank size={14} className="text-[var(--accent-phi)]" />
              <h3 className="text-xs font-semibold text-foreground uppercase">
                {isId ? "Agenda Ekonomi Hari Ini (WIB)" : "Today's Schedule (WIB)"}
              </h3>
              <Badge variant="phi">{todayEvents.length}</Badge>
            </div>
            <button
              type="button"
              onClick={() => setPage("events_calendar")}
              className="font-mono-num cursor-pointer text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Kalender Penuh →" : "Full Calendar →"}
            </button>
          </div>

          {todayEvents.length === 0 ? (
            <div className="rounded-[4px] border border-dashed border-border p-3 text-xs text-[var(--ink-muted)]">
              {isId
                ? "Tidak ada rilis ekonomi terjadwal dalam 24 jam ke depan."
                : "No scheduled economic releases within the next 24 hours."}
            </div>
          ) : (
            <div className="space-y-1.5">
              {todayEvents.slice(0, 5).map((ev) => (
                <div
                  key={ev.event_uid}
                  className="rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono-num inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)]">
                        <Clock size={10} />
                        {ev.time_wib}
                      </span>
                      <Badge
                        variant={
                          ev.importance === "HIGH"
                            ? "loss"
                            : ev.importance === "MEDIUM"
                              ? "warn"
                              : "outline"
                        }
                      >
                        {ev.country}
                      </Badge>
                      <span className="truncate font-medium text-foreground">{ev.name}</span>
                    </div>
                  </div>
                  {(ev.actual !== null || ev.consensus !== null || ev.previous !== null) && (
                    <div className="font-mono-num mt-1 flex flex-wrap gap-2.5 text-[10px] text-[var(--ink-muted)]">
                      {ev.actual !== null && (
                        <span className="font-semibold text-foreground">
                          Act {formatEventNumber(ev.actual)}
                        </span>
                      )}
                      {ev.consensus !== null && (
                        <span>Cons {formatEventNumber(ev.consensus)}</span>
                      )}
                      {ev.previous !== null && (
                        <span>Prev {formatEventNumber(ev.previous)}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-2 rounded-[5px] border border-border bg-secondary/50 px-3 py-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-[var(--ink-secondary)]">
                {isId ? "Lelang US Treasury (5 Hari Kerja):" : "US Treasury Auctions (5BD):"}
                <strong className="ml-1.5 text-foreground">
                  {typeof auctionsTotalB === "number" ? `$${auctionsTotalB.toFixed(1)}B` : "—"}
                </strong>
              </span>
              <a
                href={buildWikiUrl("/start-here/explained/00-overview/", locale)}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--accent-phi)] hover:underline"
              >
                {isId ? "Panduan membaca di Wiki ↗" : "Reading guide on Wiki ↗"}
              </a>
            </div>
            {upcomingAuctions.length > 0 && (
              <div className="space-y-1 border-t border-border/60 pt-1.5">
                {upcomingAuctions.slice(0, 4).map((auc, idx) => (
                  <div
                    key={`${auc.cusip ?? auc.issue_date ?? idx}-${idx}`}
                    className="font-mono-num flex items-center justify-between gap-2 text-[10px]"
                  >
                    <span className="truncate text-[var(--ink-secondary)]">
                      {(auc.issue_date ?? auc.auction_date ?? "—").slice(5)}{" "}
                      {auc.security_term ?? ""} {auc.security_type ?? ""}
                    </span>
                    <span className="shrink-0 font-semibold text-foreground">
                      {typeof auc.offering_amt_b === "number"
                        ? `$${auc.offering_amt_b.toFixed(1)}B`
                        : "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {digest && digest.aligned_assets.length > 0 && (
        <Card className="space-y-2 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Aset Paling Searah (20D + 1–5D)" : "Most Aligned Assets (20D + 1–5D)"}
            </span>
            <Badge variant="profit">{digest.aligned_assets.length}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {digest.aligned_assets.slice(0, 6).map((a) => {
              const bull = a.direction === "BULLISH_ALIGNED"
              return (
                <button
                  key={a.symbol}
                  type="button"
                  onClick={() => openAssetDeepDive(a.symbol)}
                  className={cn(
                    "group flex cursor-pointer flex-col rounded-[5px] border px-3 py-2 text-left transition-colors",
                    bull
                      ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/30 hover:border-[var(--semantic-profit)]"
                      : "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)]/30 hover:border-[var(--semantic-loss)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {bull ? (
                        <TrendUp size={12} className="text-[var(--semantic-profit)]" />
                      ) : (
                        <TrendDown size={12} className="text-[var(--semantic-loss)]" />
                      )}
                      <span className="font-mono-num font-semibold text-foreground">{a.symbol}</span>
                    </div>
                    <div className="font-mono-num flex items-center gap-1.5 text-[10px]">
                      <span
                        style={{
                          color: bull ? "var(--semantic-profit)" : "var(--semantic-loss)"
                        }}
                      >
                        20D {formatSigned(a.score_20d, 0)}
                      </span>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <span
                        style={{
                          color: bull ? "var(--semantic-profit)" : "var(--semantic-loss)"
                        }}
                      >
                        1–5D {formatSigned(a.score_1_5d, 0)}
                      </span>
                    </div>
                  </div>
                  {(a.top_driver_label || a.top_fast_trigger) && (
                    <div className="mt-1 truncate text-[10px] text-[var(--ink-secondary)]">
                      {a.top_driver_label
                        ? `${a.top_driver_label}${typeof a.top_driver_share_pct === "number" ? ` (${a.top_driver_share_pct.toFixed(0)}%)` : ""}`
                        : a.top_fast_trigger}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </Card>
      )}

      {digest && digest.divergent_assets.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Divergen 20D vs 1–5D:" : "Divergent 20D vs 1–5D:"}
            </span>
            {digest.divergent_assets.slice(0, 6).map((a) => (
              <button
                key={a.symbol}
                type="button"
                onClick={() => openAssetDeepDive(a.symbol)}
                className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/50 px-2 py-0.5 text-[11px] text-[var(--semantic-warn)]"
              >
                <span className="font-semibold">{a.symbol}</span>
                <span className="text-[10px] text-[var(--ink-secondary)]">
                  {formatSigned(a.score_20d, 0)}/{formatSigned(a.score_1_5d, 0)}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
