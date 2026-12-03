import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  CalendarBlank,
  Clock,
  Database,
  Info,
  Pulse,
  ShieldWarning,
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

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

export function OverviewWorkspace() {
  const { locale, calcParams, setPage, openAssetDeepDive, openCatalogSeries } = useTerminal()
  const isId = locale === "id"
  const modified = isModifiedFromDefault(calcParams)

  const impactQuery = useQuery({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact
  })

  const macroQuery = useQuery({
    queryKey: ["watch", "macro"],
    queryFn: watchApi.macro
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
    if (liveMacro && typeof activeRegimeScore === "number") {
      return Number((activeRegimeScore - liveMacro.ghostBaseline.regimeScore).toFixed(2))
    }
    const bundles = macroQuery.data?.seriesBundles
    if (bundles && activeRegimeScore !== null) {
      const dfii10 = bundles["FRED:DFII10"]?.points ?? []
      const hyOas = bundles["FRED:BAMLH0A0HYM2"]?.points ?? []
      const dxy = bundles["FRED:DTWEXBGS"]?.points ?? []
      let momentum = 0
      let count = 0
      for (const pts of [dfii10, hyOas, dxy]) {
        if (pts.length >= 21) {
          const last = pts[pts.length - 1][1]
          const prev = pts[pts.length - 21][1]
          if (Math.abs(prev) > 1e-6) {
            momentum += -(last - prev) / Math.max(0.25, Math.abs(prev))
            count += 1
          }
        }
      }
      if (count > 0) return Number((momentum / count).toFixed(2))
    }
    return null
  }, [modified, liveMacro, activeRegimeScore, canonicalRegime, macroQuery.data?.seriesBundles])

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

  const counts = useMemo(() => {
    let tailwind = 0
    let mixed = 0
    let headwind = 0
    for (const item of recomputedAssets) {
      if (item.live.verdict === "TAILWIND") tailwind += 1
      else if (item.live.verdict === "HEADWIND") headwind += 1
      else mixed += 1
    }
    return { tailwind, mixed, headwind }
  }, [recomputedAssets])

  const digest = impactQuery.data?.morningDigest ?? macroQuery.data?.morningDigest ?? null
  const changes = digest?.material_changes ?? []
  const todayEvents = digest?.today_events_wib?.events ?? []
  const auctionsTotalB =
    digest?.today_events_wib?.upcoming_auctions_total_b ??
    digest?.summary?.upcoming_auctions_total_b ??
    null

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
        isComputing={isComputing}
        isError={isComputeError}
        onRetry={() => void refetchCompute()}
      />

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

          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="xs" onClick={() => setPage("catalog")} className="gap-1">
              <Database size={12} />
              <span>{isId ? "Jelajahi 257+ Seri" : "Browse 257+ Series"}</span>
            </Button>
            <Button variant="outline" size="xs" onClick={() => setPage("macro_compass")} className="gap-1">
              <span>{isId ? "Kompas 6-Pilar" : "6-Pillar Compass"}</span>
              <ArrowRight size={11} />
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {ASSET_GROUPS_ORDER.map((groupDef) => {
            const items = recomputedAssets.filter((a) => a.canonical.group === groupDef.group)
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
                    return (
                      <button
                        key={canonical.symbol}
                        type="button"
                        onClick={() => openAssetDeepDive(canonical.symbol)}
                        className="ark-interactive-card group flex cursor-pointer flex-col justify-between rounded-[6px] border border-border bg-secondary/35 p-3 text-left hover:border-[var(--accent-phi)] hover:bg-secondary/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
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
                          </div>
                          <Badge variant={verdictVariant(live.verdict)}>{live.verdict}</Badge>
                        </div>

                        <div className="mt-2.5 flex items-baseline justify-between gap-2">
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
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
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
              <Badge variant="secondary">{changes.length}</Badge>
            </div>
            <button
              type="button"
              onClick={() => setPage("events_news")}
              className="font-mono-num cursor-pointer text-[11px] text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Radar Berita →" : "News Radar →"}
            </button>
          </div>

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
                  className="flex items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-xs"
                >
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
                  <span className="font-mono-num shrink-0 text-[10px] text-[var(--ink-muted)]">
                    {ev.actual !== null ? `A:${ev.actual}` : ev.consensus !== null ? `F:${ev.consensus}` : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/50 px-3 py-2 text-[11px]">
            <span className="font-mono-num text-[var(--ink-secondary)]">
              {isId ? "Lelang US Treasury (5 Hari Kerja):" : "US Treasury Auctions (5BD):"}
              <strong className="ml-1.5 text-foreground">
                {typeof auctionsTotalB === "number" ? `$${auctionsTotalB.toFixed(1)}B` : "—"}
              </strong>
            </span>
            <a
              href={buildWikiUrl("/start-here/glass-box/", locale)}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent-phi)] hover:underline"
            >
              {isId ? "Panduan membaca di Wiki ↗" : "Reading guide on Wiki ↗"}
            </a>
          </div>
        </Card>
      </div>

      {digest && digest.aligned_assets.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Searah 20D + 1–5D:" : "Aligned 20D + 1–5D:"}
            </span>
            {digest.aligned_assets.slice(0, 6).map((a) => {
              const bull = a.direction === "BULLISH_ALIGNED"
              return (
                <button
                  key={a.symbol}
                  type="button"
                  onClick={() => openAssetDeepDive(a.symbol)}
                  className={cn(
                    "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px]",
                    bull
                      ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)]/50 text-[var(--semantic-profit)]"
                      : "border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/50 text-[var(--semantic-loss)]"
                  )}
                >
                  {bull ? <TrendUp size={11} /> : <TrendDown size={11} />}
                  <span>{a.symbol}</span>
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
                className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/50 px-2 py-0.5 text-[11px] text-[var(--semantic-warn)]"
              >
                <span>{a.symbol}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
