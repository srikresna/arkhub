import { ArrowRight, ArrowSquareOut, Crosshair, Info, X } from "@phosphor-icons/react"
import type { WatchUiMode } from "@phark/shared"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { TransmissionInspectorCopy } from "./transmissionTypes"

export interface TransmissionInspectorBarProps {
  readonly inspector: TransmissionInspectorCopy | null
  readonly isId: boolean
  readonly uiMode: WatchUiMode
  readonly focusedNodeId: string | null
  readonly onResetFocus: () => void
  readonly onNavigatePage: (page: PageId) => void
  readonly onOpenAssetDeepDive: (symbol: string) => void
  readonly onOpenSeriesProvenance?: (seriesId: string) => void
  readonly onTraceSymbol?: (symbol: string) => void
}

export function TransmissionInspectorBar({
  inspector,
  isId,
  uiMode,
  focusedNodeId,
  onResetFocus,
  onNavigatePage,
  onOpenAssetDeepDive,
  onOpenSeriesProvenance,
  onTraceSymbol
}: TransmissionInspectorBarProps) {
  const isBeginner = uiMode === "beginner"

  if (!inspector) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-secondary/20 px-3 py-2.5 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-2">
          <Info size={14} className="shrink-0 text-[var(--accent-phi)]" />
          {isId
            ? "Klik node atau panah mana pun untuk mengunci jalur hulu → hilir dan membaca bukti empirisnya."
            : "Click any node or connecting arrow to lock its upstream → downstream path and inspect empirical weights."}
        </span>
        {focusedNodeId && (
          <Button variant="outline" size="xs" onClick={onResetFocus}>
            <X size={12} />
            {isId ? "Reset Fokus" : "Reset Focus"}
          </Button>
        )}
      </div>
    )
  }

  const title = isId ? inspector.titleId : inspector.titleEn
  const body = isId ? inspector.beginnerId : inspector.beginnerEn

  return (
    <div className="min-w-0 space-y-2.5 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/20 px-3.5 py-3 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Info size={14} className="shrink-0 text-[var(--accent-phi)]" />
            <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
              {title}
            </span>
            {inspector.seriesId && <Badge variant="outline">{inspector.seriesId}</Badge>}
            {focusedNodeId && (
              <Badge variant="phi">{isId ? "Jalur Terkunci" : "Path Locked"}</Badge>
            )}
          </div>
          <p className="leading-relaxed text-foreground">{body}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {focusedNodeId && (
            <Button variant="outline" size="xs" onClick={onResetFocus}>
              <X size={12} />
              {isId ? "Reset Fokus" : "Reset Focus"}
            </Button>
          )}
          {inspector.jumpSymbol && onTraceSymbol && (
            <Button
              variant="phi"
              size="xs"
              onClick={() => onTraceSymbol(inspector.jumpSymbol!)}
            >
              <Crosshair size={12} />
              <span>{isId ? `Lacak ${inspector.jumpSymbol} → Mentah` : `Trace ${inspector.jumpSymbol} → Raw`}</span>
            </Button>
          )}
          {inspector.jumpSymbol && (
            <Button
              variant={onTraceSymbol ? "outline" : "phi"}
              size="xs"
              onClick={() => onOpenAssetDeepDive(inspector.jumpSymbol!)}
            >
              <span>
                {isId ? `Deep Dive ${inspector.jumpSymbol}` : `${inspector.jumpSymbol} Deep Dive`}
              </span>
              <ArrowRight size={12} />
            </Button>
          )}
          {inspector.jumpPageId && inspector.jumpPageId !== "asset_deepdive" && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => onNavigatePage(inspector.jumpPageId!)}
            >
              <span>{isId ? "Buka Desk" : "Open Desk"}</span>
              <ArrowSquareOut size={12} />
            </Button>
          )}
          {!isBeginner && inspector.seriesId && onOpenSeriesProvenance && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onOpenSeriesProvenance(inspector.seriesId!)}
            >
              {isId ? "Sumber Data" : "Provenance"}
            </Button>
          )}
        </div>
      </div>

      {!isBeginner && inspector.proMetrics.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 border-t border-border/60 pt-2 sm:grid-cols-3 lg:grid-cols-5">
          {inspector.proMetrics.map((metric) => (
            <div
              key={`${inspector.id}-${metric.labelEn}`}
              className="rounded-[4px] border border-border/80 bg-card/80 px-2 py-1.5"
            >
              <div className="font-mono-num truncate text-[9px] text-[var(--ink-muted)] uppercase">
                {isId ? metric.labelId : metric.labelEn}
              </div>
              <div className="font-mono-num mt-0.5 truncate text-[11px] font-semibold text-foreground">
                {metric.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {inspector.memberAssets && inspector.memberAssets.length > 0 && (
        <div className="space-y-1.5 border-t border-border/60 pt-2">
          <div className="font-mono-num text-[9.5px] font-semibold text-[var(--ink-muted)] uppercase">
            {isId
              ? `Semua Aset di Klaster Ini (${inspector.memberAssets.length}) — klik untuk Deep Dive:`
              : `All Assets in This Cluster (${inspector.memberAssets.length}) — click for Deep Dive:`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {inspector.memberAssets.map((member) => {
              const toneColor =
                member.verdict === "TAILWIND"
                  ? "var(--semantic-profit)"
                  : member.verdict === "HEADWIND"
                    ? "var(--semantic-loss)"
                    : "var(--semantic-warn)"
              const scoreLabel =
                member.score !== null && Number.isFinite(member.score)
                  ? `${member.score > 0 ? "+" : ""}${member.score.toFixed(0)}`
                  : "—"
              return (
                <button
                  key={member.symbol}
                  type="button"
                  onClick={() => (onTraceSymbol ? onTraceSymbol(member.symbol) : onOpenAssetDeepDive(member.symbol))}
                  className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-border bg-card/90 px-2 py-1 text-[10px] transition-colors hover:border-[var(--accent-phi)] hover:bg-secondary/60"
                >
                  <span className="font-semibold text-foreground">{member.symbol}</span>
                  <span style={{ color: toneColor }} className="font-semibold">
                    {scoreLabel}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
