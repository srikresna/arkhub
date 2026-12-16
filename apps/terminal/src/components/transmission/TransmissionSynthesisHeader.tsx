import { Broadcast, CheckCircle, Compass, Gauge, WarningDiamond } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import type { TransmissionPipeId, TransmissionSynthesisHeaderModel } from "./transmissionTypes"

export interface TransmissionSynthesisHeaderProps {
  readonly synthesis: TransmissionSynthesisHeaderModel
  readonly isId: boolean
  readonly onSelectDominantPipe: (pipeId: TransmissionPipeId) => void
  readonly onSelectRegimeBreaks: () => void
}

function fmtSignedPct(val: number | null, digits = 1): string {
  if (val === null || !Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : ""
  return `${sign}${val.toFixed(digits)}%`
}

function fmtSignedNum(val: number | null, digits = 2): string {
  if (val === null || !Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : ""
  return `${sign}${val.toFixed(digits)}`
}

function reserveLabelLocalized(
  status: TransmissionSynthesisHeaderModel["regimeLens"]["reserveStatus"],
  isId: boolean
): string {
  if (status === "Scarce") return isId ? "Langka" : "Scarce"
  if (status === "Watch") return isId ? "Waspada" : "Watch"
  if (status === "Ample") return isId ? "Longgar" : "Ample"
  return "—"
}

function r2RegimeBadge(
  regime: TransmissionSynthesisHeaderModel["macroR2Confidence"]["regime"],
  isId: boolean
): { readonly label: string; readonly variant: "profit" | "phi" | "warn" | "secondary" } {
  if (regime === "MACRO_DRIVEN") {
    return { label: isId ? "Digerakkan Makro" : "Macro-Driven", variant: "profit" }
  }
  if (regime === "BALANCED") {
    return { label: isId ? "Seimbang" : "Balanced", variant: "phi" }
  }
  if (regime === "IDIOSYNCRATIC") {
    return { label: isId ? "Idiosinkratik" : "Idiosyncratic", variant: "warn" }
  }
  return { label: isId ? "N/A" : "Unavailable", variant: "secondary" }
}

export function TransmissionSynthesisHeader({
  synthesis,
  isId,
  onSelectDominantPipe,
  onSelectRegimeBreaks
}: TransmissionSynthesisHeaderProps) {
  const { dominantPipe, regimeLens, regimeBreaks, macroR2Confidence } = synthesis
  const hasBreak = regimeBreaks.activeCount > 0
  const hasWatch = regimeBreaks.watchCount > 0
  const r2Meta = r2RegimeBadge(macroR2Confidence.regime, isId)

  const reserveVariant =
    regimeLens.reserveStatus === "Scarce"
      ? "loss"
      : regimeLens.reserveStatus === "Watch"
        ? "warn"
        : regimeLens.reserveStatus === "Ample"
          ? "profit"
          : "secondary"

  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <button
        type="button"
        onClick={() => onSelectDominantPipe(dominantPipe.pipeId)}
        className="min-w-0 cursor-pointer rounded-[6px] border border-border bg-secondary/25 px-3 py-2.5 text-left transition-colors hover:border-[var(--accent-phi)]/60"
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            <Broadcast size={12} className="shrink-0 text-[var(--accent-phi)]" />
            {isId ? "Pipa Dominan" : "Dominant Pipe"}
          </span>
          {dominantPipe.tci !== null && Number.isFinite(dominantPipe.tci) && (
            <Badge variant="phi">TCI {dominantPipe.tci.toFixed(1)}%</Badge>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {isId ? dominantPipe.labelId : dominantPipe.labelEn}
          </span>
          {dominantPipe.gfevdNetTx !== null && Number.isFinite(dominantPipe.gfevdNetTx) ? (
            <Badge variant={dominantPipe.gfevdNetTx >= 0 ? "loss" : "profit"}>
              TX {fmtSignedPct(dominantPipe.gfevdNetTx, 1)}
            </Badge>
          ) : dominantPipe.avgShapleySharePct !== null &&
            Number.isFinite(dominantPipe.avgShapleySharePct) ? (
            <Badge variant="secondary">
              Shapley {dominantPipe.avgShapleySharePct.toFixed(0)}%
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
          {isId ? dominantPipe.summaryId : dominantPipe.summaryEn}
        </p>
      </button>

      <div className="min-w-0 rounded-[6px] border border-border bg-secondary/25 px-3 py-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            <Compass size={12} className="shrink-0 text-[var(--accent-phi)]" />
            {isId ? "Lensa Rezim Aktif" : "Active Regime Lens"}
          </span>
          <Badge variant={reserveVariant}>
            {isId ? "Cadangan" : "Res"}: {reserveLabelLocalized(regimeLens.reserveStatus, isId)}
          </Badge>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge variant="phi">{regimeLens.dalioQuadrant}</Badge>
          <span className="font-mono-num text-[11px] font-medium text-foreground">
            S–B {fmtSignedNum(regimeLens.stockBondBeta60d, 2)}
          </span>
          {regimeLens.sofrIorbBp !== null && Number.isFinite(regimeLens.sofrIorbBp) && (
            <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              SOFR {fmtSignedNum(regimeLens.sofrIorbBp, 1)}bp
            </span>
          )}
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
          {isId ? regimeLens.summaryId : regimeLens.summaryEn}
        </p>
      </div>

      <button
        type="button"
        onClick={onSelectRegimeBreaks}
        className={cn(
          "min-w-0 cursor-pointer rounded-[6px] border px-3 py-2.5 text-left transition-colors",
          hasBreak
            ? "border-[var(--semantic-warn)]/50 bg-[var(--semantic-warn-soft)]/30 hover:border-[var(--semantic-warn)]"
            : hasWatch
              ? "border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/20 hover:border-[var(--accent-phi)]"
              : "border-border bg-secondary/25 hover:border-[var(--semantic-profit)]/50"
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {hasBreak || hasWatch ? (
              <WarningDiamond size={12} className="shrink-0 text-[var(--semantic-warn)]" />
            ) : (
              <CheckCircle size={12} className="shrink-0 text-[var(--semantic-profit)]" />
            )}
            {isId ? "Anomali / Regime Break" : "Anomaly / Regime Break"}
          </span>
          {hasBreak ? (
            <Badge variant="warn">
              {regimeBreaks.activeCount} {isId ? "AKTIF" : "ACTIVE"}
            </Badge>
          ) : hasWatch ? (
            <Badge variant="phi">
              {regimeBreaks.watchCount} WATCH
            </Badge>
          ) : (
            <Badge variant="profit">Normal</Badge>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {regimeBreaks.items.length > 0 ? (
            regimeBreaks.items.slice(0, 3).map((item) => (
              <Badge key={item.id} variant={item.status === "BREAK" ? "warn" : "phi"}>
                {isId ? item.labelId : item.labelEn}
              </Badge>
            ))
          ) : (
            <span className="text-xs font-medium text-foreground">
              {isId ? "Transmisi Klasik Stabil" : "Classic Transmission Intact"}
            </span>
          )}
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
          {isId ? regimeBreaks.summaryId : regimeBreaks.summaryEn}
        </p>
      </button>

      <div className="min-w-0 rounded-[6px] border border-border bg-secondary/25 px-3 py-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            <Gauge size={12} className="shrink-0 text-[var(--accent-phi)]" />
            {isId ? "Macro R² Confidence" : "Macro R² Confidence"}
          </span>
          <Badge variant={r2Meta.variant}>{r2Meta.label}</Badge>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-mono-num text-base font-bold text-foreground">
            {macroR2Confidence.avgR2Pct !== null && Number.isFinite(macroR2Confidence.avgR2Pct)
              ? `${macroR2Confidence.avgR2Pct.toFixed(1)}%`
              : "—"}
          </span>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {macroR2Confidence.medianR2Pct !== null && Number.isFinite(macroR2Confidence.medianR2Pct)
              ? `med ${macroR2Confidence.medianR2Pct.toFixed(1)}%`
              : "med —"}{" "}
            · n={macroR2Confidence.sampleCount}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
          {isId ? macroR2Confidence.summaryId : macroR2Confidence.summaryEn}
        </p>
      </div>
    </div>
  )
}
