import { ShieldCheck } from "@phosphor-icons/react"
import { Badge } from "@/components/ui/badge"
import {
  dealerSignConfidenceMeta,
  formatAssetPrice,
  formatCompactUsdUnsigned,
  formatOiShort,
  humanizeDealerSignMethod,
  type NormalizedGexDealerSignDiag,
  type NormalizedGexSignFreeLevels
} from "./quantGexHelpers"

interface QuantGexDealerSignBadgeProps {
  readonly diag: NormalizedGexDealerSignDiag
  readonly isId: boolean
}

export function QuantGexDealerSignBadge({ diag, isId }: QuantGexDealerSignBadgeProps) {
  const conf = dealerSignConfidenceMeta(diag.signConfidence, isId)
  const methodLabel = humanizeDealerSignMethod(diag.signMethod, isId)

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2 text-[11px]">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Model Tanda Dealer (Net GEX & Flip)" : "Dealer Sign Model (Net GEX & Flip)"}
        </span>
        <Badge variant={conf.variant} className="font-mono-num text-[10px]">
          {conf.code}
        </Badge>
        <span className="text-[11px] font-medium text-foreground">{methodLabel}</span>
      </div>
      <div className="font-mono-num flex flex-wrap items-center gap-2.5 text-[10px] text-[var(--ink-secondary)]">
        {diag.cotTiltMultiplier !== null && (
          <span>
            COT Tilt:{" "}
            <strong className="text-foreground">
              {diag.cotTiltMultiplier >= 0 ? "+" : ""}
              {diag.cotTiltMultiplier.toFixed(2)}×
            </strong>
          </span>
        )}
        {diag.cotNetToGross !== null && (
          <span>
            {isId ? "Net/Gross COT" : "COT Net/Gross"}:{" "}
            <strong className="text-foreground">
              {diag.cotNetToGross >= 0 ? "+" : ""}
              {(diag.cotNetToGross * 100).toFixed(1)}%
            </strong>
          </span>
        )}
        {diag.strikeFlowCoveragePct !== null && (
          <span>
            {isId ? "Cakupan Flow" : "Flow Coverage"}:{" "}
            <strong className="text-foreground">{diag.strikeFlowCoveragePct.toFixed(1)}%</strong>
          </span>
        )}
      </div>
    </div>
  )
}

interface QuantGexSignFreeStripProps {
  readonly signFree: NormalizedGexSignFreeLevels
  readonly spotPrice: number | null
  readonly isId: boolean
}

export function QuantGexSignFreeStrip({
  signFree,
  spotPrice,
  isId
}: QuantGexSignFreeStripProps) {
  return (
    <div className="space-y-2 rounded-[5px] border border-[var(--accent-phi)]/30 bg-secondary/25 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ShieldCheck size={14} className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
          <span className="font-mono-num text-[10px] font-semibold tracking-wider text-foreground uppercase">
            {isId ? "Level Struktural Tanpa Asumsi Tanda" : "Sign-Free Structural Levels"}
          </span>
          <Badge variant="phi" className="font-mono-num text-[9px]">
            {isId ? "Faktual Tanpa Asumsi Tanda" : "Sign-Free Factual"}
          </Badge>
        </div>
        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
          {isId ? "100% Faktual |Γ|·OI · Nol Asumsi Posisi Dealer" : "100% Factual |Γ|·OI · Zero Dealer-Sign Assumption"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[4px] border border-border bg-card/70 p-2">
          <div className="font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
            |Γ|·OI Total Abs Gamma
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-foreground">
            {formatCompactUsdUnsigned(signFree.totalAbsGammaUsd1Pct)}
            <span className="ml-1 text-[10px] font-normal text-[var(--ink-muted)]">/ 1%</span>
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-card/70 p-2">
          <div className="font-mono-num text-[9px] font-semibold text-[var(--ink-muted)] uppercase">
            {isId ? "Konsentrasi Top-3 Gamma" : "Top-3 Gamma Concentration"}
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-semibold text-[var(--accent-phi)]">
            {signFree.gammaConcentrationTop3Pct.toFixed(1)}%
          </div>
          {signFree.topGammaStrikes.length > 0 && (
            <div className="font-mono-num mt-0.5 truncate text-[10px] text-[var(--ink-secondary)]">
              {signFree.topGammaStrikes
                .slice(0, 3)
                .map((s) => formatAssetPrice(s.strike, spotPrice))
                .join(" · ")}
            </div>
          )}
        </div>

        <div className="rounded-[4px] border border-border bg-card/70 p-2">
          <div className="font-mono-num text-[9px] font-semibold text-[var(--semantic-profit)] uppercase">
            Call OI Walls
          </div>
          <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-semibold text-foreground">
            {signFree.callOiWalls.length > 0 ? (
              signFree.callOiWalls.slice(0, 3).map((w) => (
                <span key={`cw-${w.strike}`}>
                  {formatAssetPrice(w.strike, spotPrice)}
                  <span className="ml-0.5 text-[9px] font-normal text-[var(--ink-muted)]">
                    ({formatOiShort(w.oi)})
                  </span>
                </span>
              ))
            ) : (
              <span className="text-[var(--ink-muted)]">—</span>
            )}
          </div>
        </div>

        <div className="rounded-[4px] border border-border bg-card/70 p-2">
          <div className="font-mono-num text-[9px] font-semibold text-[var(--semantic-loss)] uppercase">
            Put OI Walls
          </div>
          <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-semibold text-foreground">
            {signFree.putOiWalls.length > 0 ? (
              signFree.putOiWalls.slice(0, 3).map((w) => (
                <span key={`pw-${w.strike}`}>
                  {formatAssetPrice(w.strike, spotPrice)}
                  <span className="ml-0.5 text-[9px] font-normal text-[var(--ink-muted)]">
                    ({formatOiShort(w.oi)})
                  </span>
                </span>
              ))
            ) : (
              <span className="text-[var(--ink-muted)]">—</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
