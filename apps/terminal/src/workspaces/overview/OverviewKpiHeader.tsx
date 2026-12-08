import { useMemo } from "react"
import {
  ArrowRight,
  Clock,
  CurrencyDollar,
  GitBranch,
  Info,
  Lightning,
  ShieldWarning
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { AssetImpactPayload, WatchMacroResponse } from "@/lib/api"
import { formatNumber, formatSigned, humanizeStatusToken } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { GliCyclePhasePill } from "@/components/LiquidityCycleGauge"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export interface HeroKpiItem {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly delta: number | null
  readonly deltaText: string | null
  readonly asOf: string | null
  readonly points: readonly (readonly [string, number])[]
  readonly targetPage: PageId
  readonly seriesId: string
  readonly displaySeriesLabel?: string
  readonly provenanceSeriesId?: string | null
  readonly isComposite?: boolean
  readonly glossaryKey?: string
  readonly glossaryLabel?: string
  readonly tooltipId: string
  readonly tooltipEn: string
}

export function computeCalendarTargetDelta(
  pts: readonly (readonly [string, number])[],
  targetDays = 28
): number | null {
  if (pts.length < 2) return null
  const last = pts[pts.length - 1]
  const lastMs = Date.parse(last[0])
  if (!Number.isFinite(lastMs)) {
    const idx = Math.max(0, pts.length - 1 - Math.min(4, pts.length - 1))
    const diff = last[1] - pts[idx][1]
    return Number.isFinite(diff) ? diff : null
  }
  const targetMs = lastMs - targetDays * 86_400_000
  let bestIdx = 0
  let bestDist = Infinity
  for (let i = pts.length - 2; i >= 0; i -= 1) {
    const ms = Date.parse(pts[i][0])
    if (!Number.isFinite(ms)) continue
    const dist = Math.abs(ms - targetMs)
    if (dist < bestDist) {
      bestDist = dist
      bestIdx = i
    }
    if (ms <= targetMs) break
  }
  const diff = last[1] - pts[bestIdx][1]
  return Number.isFinite(diff) ? diff : null
}

export function buildOverviewHeroKpis(input: {
  readonly seriesBundles?: WatchMacroResponse["seriesBundles"]
  readonly liquidity?: unknown
  readonly macroBackdrop?: AssetImpactPayload["macro_backdrop"] | null
}): HeroKpiItem[] {
  const bundles = input.seriesBundles
  const liqPayload = (input.liquidity ?? null) as {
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
  const usingWalclFallback = rawLiqHistory.length === 0 && walclFallback.length > 0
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
  const liqDeltaRaw = computeCalendarTargetDelta(liqHistory, 28)
  const liqDeltaB =
    liqDeltaRaw !== null
      ? Math.abs(latestLiqB ?? 0) >= 1e5
        ? liqDeltaRaw / 1000
        : liqDeltaRaw
      : null
  const backdrop = input.macroBackdrop

  return [
    {
      id: "FRED:DFII10",
      label: "10Y Real Yield (TIPS)",
      value:
        dfii10.length > 0
          ? `${formatNumber(dfii10[dfii10.length - 1][1], 2)}%`
          : typeof backdrop?.real_yield_10y === "number"
            ? `${formatNumber(backdrop.real_yield_10y, 2)}%`
            : "—",
      delta: buildDelta(dfii10),
      deltaText:
        buildDelta(dfii10) !== null ? `${formatSigned(buildDelta(dfii10)! * 100, 0)} bp (20D)` : null,
      asOf: dfii10.length > 0 ? dfii10[dfii10.length - 1][0] : null,
      points: dfii10,
      targetPage: "macro_curve" as PageId,
      seriesId: "FRED:DFII10",
      provenanceSeriesId: "FRED:DFII10",
      glossaryKey: "us10y_real",
      glossaryLabel: "10Y Real Yield (TIPS)",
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
          : typeof backdrop?.broad_usd === "number"
            ? formatNumber(backdrop.broad_usd, 2)
            : "—",
      delta: buildDelta(dxy),
      deltaText: buildDelta(dxy) !== null ? `${formatSigned(buildDelta(dxy), 2)} (20D)` : null,
      asOf: dxy.length > 0 ? dxy[dxy.length - 1][0] : null,
      points: dxy,
      targetPage: "risk_vol" as PageId,
      seriesId: dxySeriesId,
      provenanceSeriesId: dxySeriesId,
      tooltipId:
        "Kekuatan dolar AS terhadap mata uang mitra dagang utama. Dolar menguat cenderung menekan komoditas & kripto.",
      tooltipEn:
        "Trade-weighted US dollar strength. A stronger dollar generally tightens global liquidity and weighs on commodities & crypto."
    },
    {
      id: usingWalclFallback ? "FRED:WALCL" : "NET_LIQUIDITY",
      label: usingWalclFallback ? "Fed Balance Sheet (WALCL)" : "Fed Net Liquidity",
      value: normalizedLiqT !== null ? `$${normalizedLiqT.toFixed(2)}T` : "—",
      delta: liqDeltaB,
      deltaText: liqDeltaB !== null ? `${formatSigned(liqDeltaB, 0)}B (4W)` : null,
      asOf:
        liqHistory.length > 0
          ? liqHistory[liqHistory.length - 1][0]
          : (liqPayload?.latest?.ts ?? null),
      points: liqHistory,
      targetPage: "liq_global" as PageId,
      seriesId: usingWalclFallback ? "FRED:WALCL" : "NET_LIQUIDITY",
      displaySeriesLabel: usingWalclFallback ? "FRED:WALCL" : "NET_LIQUIDITY · WALCL − TGA − RRP",
      provenanceSeriesId: usingWalclFallback ? "FRED:WALCL" : null,
      isComposite: !usingWalclFallback,
      glossaryKey: "net_liquidity",
      glossaryLabel: usingWalclFallback ? "Fed Balance Sheet (WALCL)" : "Fed Net Liquidity",
      tooltipId:
        "Likuiditas dolar bersih The Fed yang beredar (WALCL − TGA − ON RRP). Kenaikan likuiditas cenderung menopang aset berisiko.",
      tooltipEn:
        "Net dollar liquidity circulating from the Fed (WALCL − TGA − ON RRP). Rising liquidity supports risk assets."
    },
    {
      id: "FRED:BAMLH0A0HYM2",
      label: "US High-Yield OAS",
      value:
        hyOas.length > 0
          ? `${formatNumber(hyOas[hyOas.length - 1][1], 2)}%`
          : typeof backdrop?.hy_oas === "number"
            ? `${formatNumber(backdrop.hy_oas, 2)}%`
            : "—",
      delta: buildDelta(hyOas),
      deltaText:
        buildDelta(hyOas) !== null ? `${formatSigned(buildDelta(hyOas)! * 100, 0)} bp (20D)` : null,
      asOf: hyOas.length > 0 ? hyOas[hyOas.length - 1][0] : null,
      points: hyOas,
      targetPage: "risk_credit" as PageId,
      seriesId: "FRED:BAMLH0A0HYM2",
      provenanceSeriesId: "FRED:BAMLH0A0HYM2",
      glossaryKey: "hy_credit_oas",
      glossaryLabel: "US High-Yield OAS",
      tooltipId:
        "Selisih bunga obligasi korporasi berisiko tinggi vs US Treasury. Melebar cepat (>5%) menandakan stres kredit dan risk-off.",
      tooltipEn:
        "Extra yield demanded for high-yield corporate debt over US Treasuries. Rapid widening (>5%) signals credit stress and risk-off."
    }
  ]
}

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

interface OverviewRiskVetoesBannerProps {
  readonly isId: boolean
  readonly cashDrainFlag: boolean
  readonly cryptoVetoAssets: readonly string[]
  readonly ebpGuardAssets: readonly string[]
}

export function OverviewRiskVetoesBanner({
  isId,
  cashDrainFlag,
  cryptoVetoAssets,
  ebpGuardAssets
}: OverviewRiskVetoesBannerProps) {
  if (!cashDrainFlag && cryptoVetoAssets.length === 0 && ebpGuardAssets.length === 0) {
    return null
  }

  return (
    <Card className="space-y-2 border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)]/30 px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <ShieldWarning size={15} weight="fill" className="shrink-0 text-[var(--semantic-loss)]" />
        <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--semantic-loss)] uppercase">
          {isId ? "Peringatan Gerbang Risiko Aktif (Risk Vetoes)" : "Active Risk Vetoes & Tail Guards"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 text-[11px]">
        {cryptoVetoAssets.length > 0 && (
          <div className="rounded-[4px] border border-[var(--semantic-loss)]/45 bg-card/85 px-2.5 py-1 text-foreground">
            <strong className="text-[var(--semantic-loss)]">
              {isId ? "Proteksi Risiko Kripto:" : "Crypto Risk Guardrail:"}
            </strong>{" "}
            {isId
              ? `Posisi long ${cryptoVetoAssets.join(", ")} dibatasi 0.00× karena stres kredit/likuiditas.`
              : `Long sizing on ${cryptoVetoAssets.join(", ")} capped at 0.00× due to credit/liquidity stress.`}
          </div>
        )}
        {ebpGuardAssets.length > 0 && (
          <div className="rounded-[4px] border border-[var(--semantic-warn)]/45 bg-card/85 px-2.5 py-1 text-foreground">
            <strong className="text-[var(--semantic-warn)]">
              {isId ? "Overlay Defensif Logam (" : "Metals Defensive Overlay ("}
              <GlossaryTerm termKey="fed_ebp" label="EBP" />
              {"): "}
            </strong>
            {isId
              ? `Overlay defensif aktif untuk ${ebpGuardAssets.join(", ")}. Waspadai volatilitas ekor kredit.`
              : `Defensive overlay active for ${ebpGuardAssets.join(", ")}. Watch credit tail risk.`}
          </div>
        )}
        {cashDrainFlag && (
          <div className="rounded-[4px] border border-[var(--semantic-loss)]/45 bg-card/85 px-2.5 py-1 text-foreground">
            <strong className="text-[var(--semantic-loss)]">
              {isId ? "Peringatan Cash-Drain:" : "Cash-Drain Alert:"}
            </strong>{" "}
            {isId
              ? "Likuiditas dolar sedang menyusut di pasar uang. Kurangi leverage dan jaga stop-loss ketat."
              : "Dollar liquidity drain detected in funding markets. Reduce leverage and tighten stops."}
          </div>
        )}
      </div>
    </Card>
  )
}

interface OverviewKpiHeaderProps {
  readonly isId: boolean
  readonly isLoading: boolean
  readonly hasLayer1b: boolean
  readonly jkRegime: string | null
  readonly liqStatus: string | null
  readonly sofrIorbBp: number | null
  readonly cashDrainFlag: boolean
  readonly digestAsOfWib: string | null
  readonly heroKpis: readonly HeroKpiItem[]
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenCatalogSeries: (seriesId: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
}

export function OverviewKpiHeader({
  isId,
  isLoading,
  hasLayer1b,
  jkRegime,
  liqStatus,
  sofrIorbBp,
  cashDrainFlag,
  digestAsOfWib,
  heroKpis,
  onNavigatePage,
  onOpenCatalogSeries,
  onOpenSeriesProvenance
}: OverviewKpiHeaderProps) {
  const { openSeriesProvenance } = useTerminal()
  const handleProvenance = onOpenSeriesProvenance ?? openSeriesProvenance

  return (
    <>
      {hasLayer1b && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/30 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              <Lightning size={13} />
              {isId ? "Pulsa Kebijakan & Likuiditas" : "Policy & Liquidity Pulse"}
            </span>
            <GliCyclePhasePill onOpenGlobalLiquidity={() => onNavigatePage("liq_global")} />
            {jkRegime && (
              <span className="inline-flex items-center gap-1">
                <GlossaryTerm termKey="jk_daily_shock" label="JK Shock" className="font-mono-num text-[10px]" />
                <button
                  type="button"
                  onClick={() => onNavigatePage("macro_compass")}
                  className="inline-flex cursor-pointer items-center"
                >
                  <Badge variant={jkVariant(jkRegime)}>{humanizeStatusToken(jkRegime)}</Badge>
                </button>
              </span>
            )}
            {liqStatus && (
              <button
                type="button"
                onClick={() => onNavigatePage("liq_plumbing")}
                className="inline-flex cursor-pointer items-center gap-1"
              >
                <CurrencyDollar size={12} className="text-[var(--ink-muted)]" />
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Likuiditas Repo" : "Plumbing"}
                </span>
                <Badge variant={plumbingVariant(liqStatus)}>{humanizeStatusToken(liqStatus)}</Badge>
              </button>
            )}
            {typeof sofrIorbBp === "number" && (
              <span className="font-mono-num inline-flex items-center gap-1 text-[10px] text-[var(--ink-secondary)]">
                <GlossaryTerm termKey="daily_liquidity_pulse" label="SOFR−IORB" className="text-[10px]" />
                <strong className="text-foreground">{formatSigned(sofrIorbBp, 1)}bp</strong>
              </span>
            )}
            {cashDrainFlag && (
              <Badge variant="loss" className="gap-1">
                <ShieldWarning size={11} />
                {isId ? "CASH-DRAIN" : "CASH-DRAIN"}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {digestAsOfWib && (
              <span className="font-mono-num inline-flex items-center gap-1 text-[10px] text-[var(--ink-muted)]">
                <Clock size={10} />
                {digestAsOfWib}
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigatePage("liq_plumbing")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-0.5 text-[10px] text-[var(--accent-phi)] hover:underline"
            >
              <span>{isId ? "Likuiditas & Pasar Repo" : "Plumbing & Repo"}</span>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {heroKpis.map((kpi) => {
            const handlePrimaryOpen = () => {
              if (kpi.isComposite) {
                onNavigatePage(kpi.targetPage)
              } else {
                onOpenCatalogSeries(kpi.seriesId)
              }
            }
            return (
              <Card
                key={kpi.id}
                className="group min-w-0 bg-[var(--bg-surface)] p-3.5 text-[var(--ink-primary)] transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:border-[var(--accent-phi)]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1">
                    {kpi.glossaryKey ? (
                      <GlossaryTerm
                        termKey={kpi.glossaryKey}
                        label={kpi.glossaryLabel ?? kpi.label}
                        className="font-mono-num truncate text-left text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={handlePrimaryOpen}
                        className="font-mono-num cursor-pointer truncate text-left text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase transition-colors hover:text-foreground"
                      >
                        {kpi.label}
                      </button>
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={isId ? `Penjelasan ${kpi.label}` : `Explain ${kpi.label}`}
                          className="inline-flex size-8 shrink-0 cursor-help items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-secondary/60 hover:text-[var(--accent-phi)]"
                        >
                          <Info size={13} aria-hidden="true" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{isId ? kpi.tooltipId : kpi.tooltipEn}</TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {kpi.provenanceSeriesId && (
                      <button
                        type="button"
                        onClick={() => handleProvenance(kpi.provenanceSeriesId!)}
                        aria-label={isId ? `Audit seri ${kpi.provenanceSeriesId}` : `Inspect provenance ${kpi.provenanceSeriesId}`}
                        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-secondary/60 hover:text-[var(--accent-phi)]"
                      >
                        <GitBranch size={12} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigatePage(kpi.targetPage)}
                      className="font-mono-num inline-flex shrink-0 cursor-pointer items-center gap-0.5 text-[10px] text-[var(--accent-phi)] hover:underline"
                    >
                      <span>{isId ? "Detail" : "Open"}</span>
                      <ArrowRight size={10} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handlePrimaryOpen}
                  className="mt-0.5 block w-full cursor-pointer text-left"
                  aria-label={`${kpi.label} ${kpi.value}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="font-mono-num text-xl font-semibold text-[var(--ink-primary)]">
                      {kpi.value}
                    </span>
                    {kpi.deltaText && (
                      <span className="font-mono-num whitespace-nowrap text-[10px] text-[var(--ink-secondary)]">
                        {kpi.deltaText}
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <MiniSparkline points={kpi.points} />
                  </div>
                  <div className="font-mono-num mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
                    <span className="truncate">{kpi.displaySeriesLabel ?? kpi.seriesId}</span>
                    <span className="shrink-0 whitespace-nowrap">{kpi.asOf ?? "—"}</span>
                  </div>
                </button>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
