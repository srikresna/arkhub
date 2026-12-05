import { useMemo } from "react"
import {
  ArrowRight,
  Clock,
  CurrencyDollar,
  Info,
  Lightning,
  ShieldWarning
} from "@phosphor-icons/react"
import { formatSigned, humanizeStatusToken } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { GliCyclePhasePill } from "@/components/LiquidityCycleGauge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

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
  readonly tooltipId: string
  readonly tooltipEn: string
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
              {isId ? "Overlay Defensif Logam (EBP):" : "Metals Defensive Overlay (EBP):"}
            </strong>{" "}
            {isId
              ? `Overlay defensif aktif untuk ${ebpGuardAssets.join(", ")} — waspadai volatilitas ekor.`
              : `Defensive overlay active for ${ebpGuardAssets.join(", ")} — watch credit tail risk.`}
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
  onOpenCatalogSeries
}: OverviewKpiHeaderProps) {
  return (
    <>
      {hasLayer1b && (
        <Card className="flex flex-wrap items-center justify-between gap-2.5 border-[var(--accent-phi)]/30 bg-[var(--accent-phi-soft)]/15 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              <Lightning size={13} />
              {isId ? "Lapis 1B Pulse" : "Layer 1B Pulse"}
            </span>
            <GliCyclePhasePill onOpenGlobalLiquidity={() => onNavigatePage("liq_global")} />
            {jkRegime && (
              <button
                type="button"
                onClick={() => onNavigatePage("macro_compass")}
                className="inline-flex cursor-pointer items-center gap-1"
              >
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">JK Shock</span>
                <Badge variant={jkVariant(jkRegime)}>{humanizeStatusToken(jkRegime)}</Badge>
              </button>
            )}
            {liqStatus && (
              <button
                type="button"
                onClick={() => onNavigatePage("liq_plumbing")}
                className="inline-flex cursor-pointer items-center gap-1"
              >
                <CurrencyDollar size={12} className="text-[var(--ink-muted)]" />
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">Plumbing</span>
                <Badge variant={plumbingVariant(liqStatus)}>{humanizeStatusToken(liqStatus)}</Badge>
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
                className="group min-w-0 bg-[var(--bg-surface)] p-3.5 text-[var(--ink-primary)] transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:border-[var(--accent-phi)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenCatalogSeries(kpi.seriesId)}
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
                      <TooltipContent>{isId ? kpi.tooltipId : kpi.tooltipEn}</TooltipContent>
                    </Tooltip>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigatePage(kpi.targetPage)}
                    className="font-mono-num inline-flex shrink-0 cursor-pointer items-center gap-0.5 text-[10px] text-[var(--accent-phi)] hover:underline"
                  >
                    <span>{isId ? "Detail" : "Open"}</span>
                    <ArrowRight size={10} aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCatalogSeries(kpi.seriesId)}
                  className="mt-1 block w-full cursor-pointer text-left"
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
                    <span className="truncate">{kpi.seriesId}</span>
                    <span className="shrink-0 whitespace-nowrap">{kpi.asOf ?? "—"}</span>
                  </div>
                </button>
              </Card>
            ))}
          </div>
        </TooltipProvider>
      )}
    </>
  )
}
