import { useMemo, useState } from "react"
import { GridFour, Warning } from "@phosphor-icons/react"
import type { WatchQuantCorrelationResponse } from "@/lib/api"
import { formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { AuditExportMenu } from "@/components/AuditExportMenu"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getNeutralDivergingCellStyle } from "./quantUiHelpers"

type CorrWindowMode = "w20" | "w60" | "w252" | "delta"

export interface QuantCorrelationHeatmapProps {
  readonly corrData: WatchQuantCorrelationResponse
  readonly selectedPair: { readonly seriesA: string; readonly seriesB: string }
  readonly theme: "dark" | "light"
  readonly isId: boolean
  readonly onSelectPair: (pair: { readonly seriesA: string; readonly seriesB: string }) => void
}

export function QuantCorrelationHeatmap({
  corrData,
  selectedPair,
  theme,
  isId,
  onSelectPair
}: QuantCorrelationHeatmapProps) {
  const [corrMode, setCorrMode] = useState<CorrWindowMode>("w60")

  const activeCorrMatrix = useMemo(() => {
    if (corrMode === "w20") return corrData.correlations.w20
    if (corrMode === "w60") return corrData.correlations.w60
    if (corrMode === "w252") return corrData.correlations.w252
    return corrData.correlations.delta20vs252
  }, [corrData, corrMode])

  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2">
            <GridFour size={16} className="text-[var(--accent-phi)]" />
            <span>
              {isId
                ? "Heatmap Korelasi 14×14 & Deteksi Patah Rezim"
                : "14×14 Cross-Asset Correlation Heatmap & Regime-Break Detector"}
            </span>
          </CardTitle>
          <CardDescription>
            {corrMode === "delta"
              ? isId
                ? "Selisih korelasi jangka pendek terhadap jangka panjang (Δρ = 20D − 252D). Sel berbingkai emas menandakan pergeseran struktural |Δρ| ≥ 0.40."
                : "Short-vs-long correlation shift (Δρ = 20D − 252D). Highlighted cells mark structural flips where |Δρ| ≥ 0.40."
              : isId
                ? "Korelasi return harian bergulir lintas 14 pasar utama untuk mengidentifikasi klaster risiko dan diversifikasi."
                : "Rolling daily return correlations across the 14 core markets to spot risk clusters and hedges."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AuditExportMenu
            title={`14x14 Correlation Matrix (${corrMode})`}
            formula={corrMode === "delta" ? "Delta_rho = corr_20d - corr_252d" : `Pearson rolling return correlation (${corrMode})`}
            csvFilename={`arkwatch-corr-matrix-${corrMode}.csv`}
            csvHeaders={["asset", ...corrData.assets]}
            csvRows={corrData.assets.map((rowSym, rIdx) => [
              rowSym,
              ...corrData.assets.map((_, cIdx) => {
                if (rIdx === cIdx) return corrMode === "delta" ? "0.00" : "1.00"
                const v = activeCorrMatrix[rIdx]?.[cIdx]
                return typeof v === "number" ? v.toFixed(4) : ""
              })
            ])}
            seriesIds={corrData.assets.map((s) => `PRICE:${s}`)}
          />
          <div className="inline-flex flex-wrap rounded-[4px] border border-border bg-secondary p-0.5">
          {(
            [
              { id: "w20", label: "20D" },
              { id: "w60", label: "60D" },
              { id: "w252", label: "252D" },
              { id: "delta", label: "Δρ (20D−252D)" }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCorrMode(tab.id)}
              className={cn(
                "font-mono-num cursor-pointer rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition-colors",
                corrMode === tab.id
                  ? "bg-card text-[var(--accent-phi)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border/80 bg-secondary/25 px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]">
          <span>
            {isId
              ? "Klik sel mana saja untuk inspeksi Rolling Correlation & Lead–Lag ±20 hari"
              : "Click any cell to inspect Rolling Correlation & ±20D Lead–Lag"}
          </span>
          <span className="font-semibold text-[var(--accent-phi)]">
            {selectedPair.seriesA} × {selectedPair.seriesB}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-separate border-spacing-0.5 text-[10px]">
            <thead>
              <tr className="font-mono-num text-[var(--ink-muted)]">
                <th className="sticky left-0 z-10 bg-card px-2 py-1 text-left font-semibold">
                  {isId ? "Aset" : "Asset"}
                </th>
                {corrData.assets.map((colSym) => (
                  <th key={colSym} className="px-1 py-1 text-center font-semibold">
                    {colSym}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {corrData.assets.map((rowSym, rIdx) => (
                <tr key={rowSym}>
                  <td className="sticky left-0 z-10 bg-card px-2 py-1 font-semibold text-foreground">
                    {rowSym}
                  </td>
                  {corrData.assets.map((colSym, cIdx) => {
                    const val = activeCorrMatrix[rIdx]?.[cIdx] ?? null
                    const isDiag = rIdx === cIdx
                    const isSelectedCell =
                      !isDiag &&
                      ((selectedPair.seriesA === rowSym && selectedPair.seriesB === colSym) ||
                        (selectedPair.seriesA === colSym && selectedPair.seriesB === rowSym))
                    const isBreak =
                      !isDiag &&
                      corrMode === "delta" &&
                      val !== null &&
                      Math.abs(val) >= 0.4
                    const cellStyle = isDiag
                      ? {
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--ink-muted)"
                        }
                      : getNeutralDivergingCellStyle(val, theme, corrMode === "delta" ? 0.85 : 1)
                    return (
                      <td
                        key={`${rowSym}-${colSym}`}
                        role={!isDiag ? "button" : undefined}
                        tabIndex={!isDiag ? 0 : undefined}
                        title={`${rowSym} × ${colSym}: ${val !== null ? formatSigned(val, 2) : "—"}`}
                        onClick={() => {
                          if (!isDiag) {
                            onSelectPair({ seriesA: rowSym, seriesB: colSym })
                          }
                        }}
                        onKeyDown={(e) => {
                          if (!isDiag && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault()
                            onSelectPair({ seriesA: rowSym, seriesB: colSym })
                          }
                        }}
                        className={cn(
                          "rounded-[3px] px-1 py-1.5 text-center transition-all",
                          !isDiag &&
                            "cursor-pointer hover:ring-1 hover:ring-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]",
                          isBreak && !isSelectedCell && "ring-1 ring-[var(--accent-phi)] font-bold",
                          isSelectedCell && "ring-2 ring-[var(--accent-phi)] font-bold"
                        )}
                        style={cellStyle}
                      >
                        {isDiag
                          ? corrMode === "delta"
                            ? "0.00"
                            : "1.00"
                          : val !== null
                            ? formatSigned(val, 2)
                            : "—"}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {corrData.correlations.regimeBreaks.length > 0 && (
          <div className="space-y-2 rounded-[6px] border border-border bg-secondary/25 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Warning size={14} className="text-[var(--semantic-warn)]" />
              <span>
                {isId
                  ? `Pergeseran Korelasi Struktural Aktif (|Δρ| ≥ 0.40 · ${corrData.correlations.regimeBreaks.length} pasangan)`
                  : `Active Structural Correlation Breaks (|Δρ| ≥ 0.40 · ${corrData.correlations.regimeBreaks.length} pairs)`}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {corrData.correlations.regimeBreaks.slice(0, 6).map((brk) => (
                <button
                  key={`${brk.assetA}-${brk.assetB}`}
                  type="button"
                  onClick={() => onSelectPair({ seriesA: brk.assetA, seriesB: brk.assetB })}
                  className="font-mono-num flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-border bg-card px-2.5 py-1.5 text-left text-[11px] transition-colors hover:border-[var(--accent-phi)]"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-foreground">
                      {brk.assetA} × {brk.assetB}
                    </span>
                    {brk.signFlip && <Badge variant="warn">FLIP</Badge>}
                  </div>
                  <div className="text-right">
                    <span
                      className="font-semibold"
                      style={{
                        color:
                          brk.delta > 0
                            ? theme === "light"
                              ? "#0369a1"
                              : "#38bdf8"
                            : brk.delta < 0
                              ? theme === "light"
                                ? "#7e22ce"
                                : "#c084fc"
                              : "var(--ink-muted)"
                      }}
                    >
                      Δ {formatSigned(brk.delta, 2)}
                    </span>
                    <span className="ml-1.5 text-[10px] text-[var(--ink-muted)]">
                      ({formatSigned(brk.corr252, 2)} → {formatSigned(brk.corr20, 2)})
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
