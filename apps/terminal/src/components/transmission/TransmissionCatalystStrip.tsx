import { ArrowSquareOut, Broadcast, Flame, Scales, Stack } from "@phosphor-icons/react"
import type { TracePillarId } from "@phark/shared"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { TransmissionEcosystemOverlay } from "./transmissionTypes"

export interface TransmissionCatalystStripProps {
  readonly ecosystem: TransmissionEcosystemOverlay
  readonly isId: boolean
  readonly onTraceSymbol: (symbol: string) => void
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
  readonly onSelectPillar?: (pillarId: TracePillarId) => void
}

function fmtSigned(v: number | null, digits = 2): string {
  if (v === null || !Number.isFinite(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}`
}

function statusBadgeVariant(status: string | null): "loss" | "warn" | "profit" | "outline" {
  const s = (status ?? "").toUpperCase()
  if (s === "BREAK" || s.includes("TIGHT") || s.includes("HIGH") || s.includes("STRESS") || s.includes("ELEVATED")) return "warn"
  if (s.includes("EXPAND") || s.includes("ACCEL") || s.includes("COOL") || s === "NORMAL") return "profit"
  if (s.includes("FALL") || s.includes("CONTRACT")) return "loss"
  return "outline"
}

export function TransmissionCatalystStrip({
  ecosystem,
  isId,
  onTraceSymbol,
  onNavigatePage,
  onOpenSeriesProvenance,
  onSelectPillar
}: TransmissionCatalystStripProps) {
  const { catalysts, sixPillars, flowGate } = ecosystem

  const hasWaveCSignals = Boolean(
    catalysts.oilPhysicalRegime ||
      catalysts.bojRisk ||
      catalysts.boeStance ||
      catalysts.maxJumpProbPct !== null ||
      catalysts.topStraddleLabel ||
      catalysts.activeCatalysts.length > 0
  )

  return (
    <div className="space-y-2 rounded-[6px] border border-border bg-secondary/15 p-2.5">
      {hasWaveCSignals && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-num inline-flex items-center gap-1 text-[9.5px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
            <Broadcast size={12} />
            {isId ? "L0 · Katalis & Sinyal Wave C" : "L0 · Live Catalysts & Wave C"}
          </span>

          {catalysts.oilPhysicalRegime && (
            <button
              type="button"
              onClick={() => onTraceSymbol("CL1")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[10px] text-foreground transition-colors hover:border-[var(--accent-phi)]"
            >
              <Flame size={11} className="text-[var(--semantic-warn)]" />
              <span>Oil:</span>
              <span className="font-semibold text-[var(--semantic-warn)]">{catalysts.oilPhysicalRegime}</span>
            </button>
          )}

          {catalysts.bojRisk && (
            <button
              type="button"
              onClick={() => onTraceSymbol("USDJPY")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[10px] text-foreground transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>BoJ:</span>
              <span className="font-semibold text-[var(--semantic-warn)]">{catalysts.bojRisk}</span>
            </button>
          )}

          {catalysts.boeStance && (
            <button
              type="button"
              onClick={() => onTraceSymbol("GBPUSD")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[10px] text-foreground transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>BoE:</span>
              <span className="font-semibold text-foreground">{catalysts.boeStance}</span>
            </button>
          )}

          {catalysts.maxJumpProbPct !== null && catalysts.maxJumpSymbol && (
            <button
              type="button"
              onClick={() => onTraceSymbol(catalysts.maxJumpSymbol!)}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[10px] text-foreground transition-colors hover:border-[var(--accent-phi)]"
            >
              <span>CJM Jump:</span>
              <span className="font-semibold text-[var(--semantic-warn)]">
                {catalysts.maxJumpSymbol} {catalysts.maxJumpProbPct.toFixed(0)}%
              </span>
            </button>
          )}

          {catalysts.topStraddleLabel && catalysts.topStraddleIvRv !== null && (
            <button
              type="button"
              onClick={() => onNavigatePage("quant_events_audit")}
              className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-foreground"
            >
              <span>Straddle IV/RV:</span>
              <span className="font-semibold text-foreground">
                {catalysts.topStraddleLabel} ({catalysts.topStraddleIvRv.toFixed(2)}x)
              </span>
            </button>
          )}

          {catalysts.activeCatalysts.slice(0, 2).map((cat) => (
            <Badge
              key={`${cat.archetype}-${cat.label}`}
              variant={statusBadgeVariant(cat.severity)}
              title={cat.headline}
              className="max-w-[240px] truncate"
            >
              {cat.label}
            </Badge>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-7">
        {sixPillars.map((pillar) => {
          const tone =
            pillar.value === null
              ? "text-[var(--ink-muted)]"
              : pillar.value >= 0.35
                ? "text-[var(--semantic-profit)]"
                : pillar.value <= -0.35
                  ? "text-[var(--semantic-loss)]"
                  : "text-foreground"
          return (
            <button
              key={pillar.pillarId}
              type="button"
              onClick={() => {
                if (onSelectPillar) onSelectPillar(pillar.pillarId)
                else if (pillar.primarySeriesId && onOpenSeriesProvenance) onOpenSeriesProvenance(pillar.primarySeriesId)
                else onNavigatePage(pillar.jumpPageId)
              }}
              className="flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-[5px] border border-border bg-card/90 px-2 py-1.5 text-left transition-colors hover:border-[var(--accent-phi)]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num inline-flex items-center gap-1 truncate text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
                  <Stack size={10} className="shrink-0 text-[var(--accent-phi)]" />
                  <span className="truncate">{isId ? pillar.shortLabelId : pillar.shortLabelEn}</span>
                </span>
                {pillar.weight !== null && (
                  <span className="font-mono-num shrink-0 text-[8.5px] text-[var(--ink-muted)]">
                    {Math.round(pillar.weight * 100)}%
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className={cn("font-mono-num text-xs font-semibold", tone)}>
                  {pillar.value !== null ? `z ${fmtSigned(pillar.value, 2)}` : "—"}
                </span>
                <span className="font-mono-num truncate text-[8.5px] text-[var(--ink-secondary)] uppercase">
                  {pillar.state}
                </span>
              </div>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => {
            if (flowGate.topDivergence) onTraceSymbol(flowGate.topDivergence.symbol)
            else onNavigatePage("flow_divergence")
          }}
          className="col-span-2 flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-[5px] border border-border bg-card/90 px-2.5 py-1.5 text-left transition-colors hover:border-[var(--accent-phi)] sm:col-span-3 lg:col-span-1"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono-num inline-flex items-center gap-1 truncate text-[9px] font-semibold text-[var(--accent-phi)] uppercase">
              <Scales size={10} className="shrink-0" />
              <span>R5 · FLOW</span>
            </span>
            <ArrowSquareOut size={10} className="shrink-0 text-[var(--ink-muted)]" />
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={cn(
                "font-mono-num truncate text-xs font-semibold",
                flowGate.status === "BREAK"
                  ? "text-[var(--semantic-warn)]"
                  : flowGate.status === "WATCH"
                    ? "text-[var(--accent-phi)]"
                    : "text-[var(--semantic-profit)]"
              )}
            >
              {flowGate.topDivergence
                ? `${flowGate.topDivergence.symbol} ${flowGate.topDivergence.gap > 0 ? "+" : ""}${flowGate.topDivergence.gap.toFixed(0)}`
                : flowGate.status}
            </span>
            <span className="font-mono-num shrink-0 text-[8.5px] text-[var(--ink-muted)]">
              {flowGate.trackedCount > 0 ? `${flowGate.trackedCount} COT` : "FLOW"}
            </span>
          </div>
        </button>
      </div>
    </div>
  )
}
