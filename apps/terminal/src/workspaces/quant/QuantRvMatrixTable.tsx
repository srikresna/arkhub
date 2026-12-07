import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import {
  fmtSigned,
  humanizeDalioFit,
  humanizeRvSignal,
  type NormalizedRvRow
} from "./quantCtaRvNormalizers"

interface QuantRvMatrixTableProps {
  readonly pairs: readonly NormalizedRvRow[]
  readonly isId: boolean
}

export function QuantRvMatrixTable({ pairs, isId }: QuantRvMatrixTableProps) {
  return (
    <div className="w-full max-w-full overflow-x-auto rounded-[4px] border border-border">
      <table className="w-full min-w-[820px] text-left text-xs">
        <thead>
          <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
            <th className="px-2.5 py-2">{isId ? "Pasangan RV" : "RV Pair"}</th>
            <th className="px-2 py-2 text-right">{isId ? "Spread" : "Latest"}</th>
            <th className="px-2 py-2 text-right">{isId ? "Rasio Hedge" : "Hedge Ratio"}</th>
            <th className="px-2 py-2 text-right">252D Z</th>
            <th className="px-2 py-2 text-right">60D OU HL</th>
            <th className="px-2 py-2 text-right">20D Mom</th>
            <th className="px-2 py-2 text-right">Vol-Adj Carry</th>
            <th className="px-2 py-2">{isId ? "Sinyal" : "Signal"}</th>
            <th className="px-2.5 py-2">{isId ? "Afinitas Dalio" : "Dalio Fit"}</th>
          </tr>
        </thead>
        <tbody className="font-mono-num divide-y divide-border/60">
          {pairs.map((row) => {
            const sig = humanizeRvSignal(row.signalState, isId)
            const fit = humanizeDalioFit(row.currentFit, isId)
            const zColor =
              row.zScore252d === null
                ? "var(--ink-muted)"
                : row.zScore252d >= 1.5
                  ? "var(--semantic-loss)"
                  : row.zScore252d <= -1.5
                    ? "var(--semantic-profit)"
                    : "var(--ink-primary)"
            const latestText =
              row.latestValue === null
                ? "—"
                : row.spreadType === "rate_spread_bp"
                  ? `${row.latestValue >= 0 ? "+" : ""}${row.latestValue.toFixed(1)} bp`
                  : row.latestValue.toFixed(Math.abs(row.latestValue) < 10 ? 4 : 2)
            return (
              <tr
                key={row.pairId}
                className={cn(
                  "transition-colors hover:bg-secondary/35",
                  row.status !== "ok" && "opacity-60"
                )}
              >
                <td className="px-2.5 py-2 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-foreground">{row.pairId}</span>
                    <Badge variant="outline" className="px-1 py-0 text-[8px]">
                      {row.category}
                    </Badge>
                  </div>
                  <div className="font-sans text-[10px] text-[var(--ink-muted)]">{row.label}</div>
                </td>
                <td className="px-2 py-2 text-right font-semibold text-foreground whitespace-nowrap">
                  {latestText}
                </td>
                <td className="px-2 py-2 text-right text-[var(--ink-secondary)] whitespace-nowrap">
                  {row.volNeutralHedgeRatio !== null ? `${row.volNeutralHedgeRatio.toFixed(2)}x` : "—"}
                </td>
                <td className="px-2 py-2 text-right font-semibold whitespace-nowrap" style={{ color: zColor }}>
                  {fmtSigned(row.zScore252d, 2, "σ")}
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1">
                    <span className="text-foreground">
                      {row.halfLife60d !== null ? `${row.halfLife60d.toFixed(1)}d` : "—"}
                    </span>
                    {row.meanReverting && (
                      <Badge variant="profit" className="px-1 py-0 text-[8px]">
                        MR
                      </Badge>
                    )}
                  </div>
                </td>
                <td
                  className="px-2 py-2 text-right whitespace-nowrap"
                  style={{
                    color:
                      row.momentum20d === null
                        ? "var(--ink-muted)"
                        : row.momentum20d > 0
                          ? "var(--semantic-profit)"
                          : row.momentum20d < 0
                            ? "var(--semantic-loss)"
                            : "var(--ink-secondary)"
                  }}
                >
                  {row.momentum20d !== null
                    ? `${row.momentum20d > 0 ? "+" : ""}${row.momentum20d.toFixed(row.momentumUnit === "bp" ? 1 : 2)}${row.momentumUnit === "bp" ? " bp" : "%"}`
                    : "—"}
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap text-[var(--ink-secondary)]">
                  {row.volAdjCarry !== null ? fmtSigned(row.volAdjCarry, 2) : "—"}
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <Badge variant={sig.variant}>{sig.text}</Badge>
                </td>
                <td className="px-2.5 py-2 whitespace-nowrap">
                  <Badge variant={fit.variant}>{fit.text}</Badge>
                  {row.longLegA.length > 0 && (
                    <div className="mt-0.5 text-[9px] text-[var(--ink-muted)]">
                      +A: {row.longLegA.join("/")}
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
          {pairs.length === 0 && (
            <tr>
              <td colSpan={9} className="px-3 py-6 text-center text-xs text-[var(--ink-muted)]">
                {isId ? "Data Matriks RV 10-pasangan belum tersedia." : "10-Pair RV Matrix snapshot unavailable."}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
