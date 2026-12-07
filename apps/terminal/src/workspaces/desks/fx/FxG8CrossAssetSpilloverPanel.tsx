import { useMemo, useState } from "react"
import { BookOpen, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { FxG8CrossAssetSpillover } from "@/lib/api"
import { buildFxCarryCrashRegimeShiftReceipt } from "@/lib/auditReceipts"
import { isFiniteNum as isNum } from "@/lib/i096Format"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { CurrencyPairFlag } from "@/components/CurrencyFlagBadge"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { filterCrossAssetRegimeShifts, heatmapCorrelationStyle } from "./fxG8Helpers"

function fmtSigned(v: number | null | undefined, digits = 2): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}` : "—"
}

interface FxG8CrossAssetSpilloverPanelProps {
  readonly isId: boolean
  readonly spillover: FxG8CrossAssetSpillover | null | undefined
  readonly fsiTotal?: number | null
  readonly vix?: number | null
  readonly move?: number | null
  readonly xccyShortageActive?: boolean
}

export function FxG8CrossAssetSpilloverPanel({
  isId,
  spillover,
  fsiTotal,
  vix,
  move,
  xccyShortageActive
}: FxG8CrossAssetSpilloverPanelProps) {
  const { theme, uiMode, openAssetDeepDive, openGlossary } = useTerminal()
  const isQuant = uiMode === "quant"
  const [windowMode, setWindowMode] = useState<"20d" | "60d">("20d")

  const shifts = useMemo(
    () => filterCrossAssetRegimeShifts(spillover, spillover?.regime_shift_threshold ?? 0.35),
    [spillover]
  )

  if (!spillover || spillover.fx_symbols.length === 0) {
    return (
      <Card className="p-5 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Menunggu matriks spillover korelasi FX ↔ Lintas Aset (20D/60D EOD)."
          : "Awaiting FX ↔ Cross-Asset correlation spillover matrix (20D/60D EOD)."}
      </Card>
    )
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono-num text-xs font-semibold tracking-wider text-foreground uppercase">
              {isId
                ? "Spillover Korelasi FX G8 ↔ 11 Aset Non-FX (Harian EOD Anti-Epps)"
                : "FX G8 ↔ 11 Non-FX Cross-Asset Correlation Spillover (Daily EOD)"}
            </h2>
            <Badge variant={shifts.length > 0 ? "warn" : "secondary"}>
              {shifts.length} {isId ? "Pergeseran Rezim" : "Regime Shifts"}
            </Badge>
            {spillover.as_of && (
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {isId ? "Per" : "As of"} {spillover.as_of}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            {isId
              ? "Log-return harian EOD selaras antar 10 simbol FX dan 11 aset non-FX. Skala warna non-PnL: biru = korelasi positif, ungu = korelasi negatif. Patahan rezim ditandai saat |r_20D − r_60D| ≥ 0.35."
              : "Aligned daily EOD log-returns across 10 FX symbols and 11 non-FX assets. Non-PnL scale: blue = positive correlation, violet = negative correlation. Regime shifts fire when |r_20D − r_60D| ≥ 0.35."}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-[4px] border border-border bg-secondary/40 p-0.5">
            {(["20d", "60d"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowMode(w)}
                className={cn(
                  "font-mono-num min-h-[30px] cursor-pointer rounded-[3px] border px-2 text-[10px] uppercase sm:min-h-6",
                  windowMode === w
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-transparent text-[var(--ink-secondary)] hover:text-foreground"
                )}
              >
                {w.toUpperCase()}
              </button>
            ))}
          </div>
          {isQuant && (
            <AuditMathButton
              receipt={buildFxCarryCrashRegimeShiftReceipt(spillover, {
                fsiTotal,
                vix,
                move,
                xccyShortageActive
              })}
            />
          )}
          <button
            type="button"
            onClick={() => openGlossary("fx_cross_asset_regime_shift")}
            className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary/40 text-[var(--ink-muted)] hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)] sm:min-h-7 sm:min-w-7"
            aria-label="Glossary Cross-Asset Regime Shift"
          >
            <BookOpen size={13} />
          </button>
        </div>
      </div>

      {shifts.length > 0 && (
        <div className="space-y-2">
          <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-[var(--semantic-warn)] uppercase">
            <Warning size={13} />
            <span>
              {isId
                ? `Anomali Pergeseran Rezim Korelasi (|r_20D − r_60D| ≥ ${spillover.regime_shift_threshold.toFixed(2)})`
                : `Correlation Regime-Shift Anomalies (|r_20D − r_60D| ≥ ${spillover.regime_shift_threshold.toFixed(2)})`}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {shifts.slice(0, isQuant ? 9 : 4).map((sh) => (
              <button
                key={`${sh.fx_symbol}-${sh.asset_symbol}`}
                type="button"
                onClick={() => openAssetDeepDive(sh.fx_symbol)}
                className="cursor-pointer space-y-1.5 rounded-[5px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/20 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CurrencyPairFlag symbol={sh.fx_symbol} size="xs" />
                    <span className="font-mono-num text-xs font-semibold text-foreground">
                      {sh.fx_symbol} ↔ {sh.asset_symbol}
                    </span>
                  </div>
                  <Badge variant="warn" className="font-mono-num text-[9px]">
                    Δr {fmtSigned(sh.shift_delta, 2)}
                  </Badge>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {isId ? sh.note_id : sh.note_en}
                </p>
                {isQuant && (
                  <div className="font-mono-num flex items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                    <span>20D {fmtSigned(sh.r_20d, 2)}</span>
                    <span>·</span>
                    <span>60D {fmtSigned(sh.r_60d, 2)}</span>
                    <span>·</span>
                    <span>EWMA15 {fmtSigned(sh.ewma_15d, 2)}</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-[5px] border border-border">
        <table className="w-full min-w-[760px] border-collapse text-center font-mono-num text-[11px]">
          <thead>
            <tr className="border-b border-border bg-secondary/75 text-[10px] text-[var(--ink-muted)] uppercase">
              <th className="px-2.5 py-2 text-left">FX \ Asset</th>
              {spillover.non_fx_symbols.map((sym) => (
                <th key={sym} className="px-1.5 py-2">
                  {sym}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spillover.fx_symbols.map((fxSym) => (
              <tr key={fxSym} className="border-b border-border/50 last:border-b-0">
                <th className="bg-secondary/45 px-2.5 py-1.5 text-left">
                  <button
                    type="button"
                    onClick={() => openAssetDeepDive(fxSym)}
                    className="inline-flex cursor-pointer items-center gap-1.5 hover:text-[var(--accent-phi)]"
                  >
                    <CurrencyPairFlag symbol={fxSym} size="xs" />
                    <span className="text-[11px] font-semibold text-foreground">{fxSym}</span>
                  </button>
                </th>
                {spillover.non_fx_symbols.map((assetSym) => {
                  const cell = spillover.matrix?.[fxSym]?.[assetSym]
                  const rVal = windowMode === "20d" ? cell?.r_20d : cell?.r_60d
                  const tone = heatmapCorrelationStyle(isNum(rVal) ? rVal : 0, theme)
                  const shifted = Boolean(cell?.regime_shift)
                  return (
                    <td
                      key={`${fxSym}-${assetSym}`}
                      style={{ backgroundColor: tone.backgroundColor, color: tone.color }}
                      className={cn(
                        "px-1.5 py-1.5 font-semibold",
                        shifted && "ring-1 ring-inset ring-[var(--semantic-warn)]"
                      )}
                      title={
                        cell
                          ? `${fxSym}↔${assetSym}: 20D ${fmtSigned(cell.r_20d)} / 60D ${fmtSigned(cell.r_60d)} / Δr ${fmtSigned(cell.shift_delta)}`
                          : undefined
                      }
                    >
                      <div>{fmtSigned(rVal, 2)}</div>
                      {isQuant && shifted && (
                        <div className="text-[8px] font-bold text-[var(--semantic-warn)]">
                          Δ{fmtSigned(cell?.shift_delta, 2)}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
